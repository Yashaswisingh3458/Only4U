#!/bin/bash
# Quick HTTPS setup for testing on IP address

echo "🔐 Setting up HTTPS for OnlyFu..."

# Check if mkcert is installed
if ! command -v mkcert &> /dev/null; then
    echo "❌ mkcert not found. Installing..."
    
    # Detect OS and install mkcert
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        brew install mkcert nss
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux
        sudo apt update && sudo apt install -y mkcert libnss3-tools
    elif [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "cygwin" ]]; then
        # Windows
        echo "For Windows, install with: choco install mkcert"
        exit 1
    fi
fi

echo "✓ mkcert found"

# Get local IP
LOCAL_IP=$(ipconfig getifaddr en0 2>/dev/null || hostname -I | awk '{print $1}')
echo "📍 Local IP: $LOCAL_IP"

# Create certificate
echo "🔑 Creating self-signed certificate..."
mkcert -install
mkcert -key-file key.pem -cert-file cert.pem localhost 127.0.0.1 "$LOCAL_IP"

echo ""
echo "✅ Certificate created!"
echo ""
echo "To start the app with HTTPS, run:"
echo "  HTTPS=true SSL_CRT_FILE=./cert.pem SSL_KEY_FILE=./key.pem npm start"
echo ""
echo "Then access the app via:"
echo "  User 1: https://localhost:3000"
echo "  User 2: https://$LOCAL_IP:3000"
echo ""
echo "⚠️  Accept the certificate warning (it's self-signed)"
