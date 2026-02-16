// connection.js — WebSocket client manager
'use strict';

class Connection {
  constructor(url) {
    this.url = url;
    this.ws = null;
    this.onMessage = null;
    this.reconnectDelay = 1000;
    this.maxReconnectDelay = 30000;
    this.paused = false;

    this.connect();

    // Pause when tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.paused = true;
      } else {
        this.paused = false;
        this.requestRefresh();
      }
    });
  }

  connect() {
    try {
      this.ws = new WebSocket(this.url);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.reconnectDelay = 1000;
      };

      this.ws.onmessage = (event) => {
        if (this.paused) return;

        const data = new Uint8Array(event.data);
        if (data.length < 3) return;

        const type = data[0];
        const len = data[1] | (data[2] << 8);
        const payload = new TextDecoder().decode(data.slice(3, 3 + len));

        try {
          const parsed = JSON.parse(payload);
          if (this.onMessage) {
            this.onMessage(type, parsed);
          }
        } catch (e) {
          console.error('Parse error:', e);
        }
      };

      this.ws.onclose = () => {
        console.log('WebSocket disconnected, reconnecting in', this.reconnectDelay, 'ms');
        setTimeout(() => this.connect(), this.reconnectDelay);
        this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, this.maxReconnectDelay);
      };

      this.ws.onerror = (err) => {
        console.error('WebSocket error');
        this.ws.close();
      };
    } catch (e) {
      console.error('Connection failed:', e);
      setTimeout(() => this.connect(), this.reconnectDelay);
    }
  }

  requestRefresh() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(new Uint8Array([0xFF]));
    }
  }
}
