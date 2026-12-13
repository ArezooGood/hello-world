// Browser side of the OpenAI Realtime speech-to-speech connection (WebRTC).
// Audio goes peer-to-peer; events (transcripts, tool calls) flow over the "oai-events" data channel.

export class RealtimeClient {
  constructor() {
    this.handlers = {};
    this.calls = [];
    this.followUps = 0;
  }

  on(name, fn) {
    (this.handlers[name] ??= []).push(fn);
    return this;
  }

  emit(name, data) {
    for (const fn of this.handlers[name] ?? []) fn(data);
  }

  async connect({ voice, model, speed }) {
    const pc = (this.pc = new RTCPeerConnection());
    const audioEl = (this.audioEl = new Audio());
    audioEl.autoplay = true;

    pc.ontrack = (e) => {
      audioEl.srcObject = e.streams[0];
      this.emit('remote-stream', e.streams[0]);
    };
    pc.onconnectionstatechange = () => {
      if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) this.emit('closed', pc.connectionState);
    };

    this.mic = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    this.emit('mic-stream', this.mic);
    for (const track of this.mic.getTracks()) pc.addTrack(track, this.mic);

    const dc = (this.dc = pc.createDataChannel('oai-events'));
    dc.onopen = () => this.emit('open');
    dc.onmessage = (m) => {
      try {
        this._handle(JSON.parse(m.data));
      } catch (err) {
        console.error('[realtime] bad event', err);
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const qs = new URLSearchParams({ voice, model, speed: String(speed) });
    const res = await fetch(`/api/session?${qs}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/sdp' },
      body: offer.sdp,
    });
    const text = await res.text();
    if (!res.ok) {
      let message = text;
      try {
        message = JSON.parse(text).error || text;
      } catch {}
      throw new Error(message);
    }
    await pc.setRemoteDescription({ type: 'answer', sdp: text });
  }

  send(event) {
    if (this.dc?.readyState === 'open') this.dc.send(JSON.stringify(event));
  }

  /** Add hidden context for the model (no reply is triggered). */
  note(text) {
    this.send({
      type: 'conversation.item.create',
      item: { type: 'message', role: 'system', content: [{ type: 'input_text', text }] },
    });
  }

  /** Ask the model to speak now, optionally after a hidden note. */
  prompt(text) {
    if (text) this.note(text);
    this.send({ type: 'response.create' });
  }

  setMuted(muted) {
    for (const t of this.mic?.getAudioTracks() ?? []) t.enabled = !muted;
  }

  disconnect() {
    try {
      this.dc?.close();
      this.pc?.close();
    } catch {}
    for (const t of this.mic?.getTracks() ?? []) t.stop();
    if (this.audioEl) this.audioEl.srcObject = null;
    this.dc = this.pc = this.mic = null;
  }

  _handle(e) {
    switch (e.type) {
      case 'input_audio_buffer.speech_started':
        this.followUps = 0;
        this.emit('user-speaking', true);
        break;
      case 'input_audio_buffer.speech_stopped':
        this.emit('user-speaking', false);
        break;
      case 'conversation.item.input_audio_transcription.completed':
        if (e.transcript) this.emit('user-transcript', e.transcript);
        break;
      case 'response.created':
        this.calls = [];
        this.emit('response-start');
        break;
      case 'response.output_audio_transcript.delta':
        this.emit('assistant-delta', e.delta ?? '');
        break;
      case 'response.output_item.done':
        if (e.item?.type === 'function_call') this._runTool(e.item);
        break;
      case 'response.done':
        this._finishResponse(e.response);
        this.emit('response-done', e.response);
        break;
      case 'error':
        console.error('[realtime]', e.error);
        this.emit('error', e.error?.message ?? 'Realtime error');
        break;
    }
  }

  _runTool(item) {
    let args = {};
    try {
      args = JSON.parse(item.arguments || '{}');
    } catch {}
    this.calls.push(item.call_id);
    this.emit('tool', { name: item.name, args });
    this.send({
      type: 'conversation.item.create',
      item: { type: 'function_call_output', call_id: item.call_id, output: JSON.stringify({ ok: true }) },
    });
  }

  // If a response only contained tool calls (no speech), ask the model to go on talking.
  _finishResponse(response) {
    const output = response?.output ?? [];
    const hadCall = output.some((o) => o.type === 'function_call');
    const hadSpeech = output.some((o) => o.type === 'message');
    if (hadCall && !hadSpeech && response?.status === 'completed' && this.followUps < 2) {
      this.followUps++;
      this.send({ type: 'response.create' });
    }
  }
}
