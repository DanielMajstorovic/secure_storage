# Secure Storage

  End-to-end encrypted file storage and sharing system. Files are encrypted/decrypted exclusively in the browser using
  the WebCrypto API — the server never sees plaintext content or keys.

## Prerequisites

  - Docker & Docker Compose

### Setup

  1. Trust the CA certificate

    Import certs/ca.crt into your browser trusted certificate store.

  2. Start

    docker compose up -d --build

  3. Open https://localhost