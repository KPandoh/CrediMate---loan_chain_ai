# KYC Backend Server

Backend server for KYC document verification using OCR.

## 🚀 Quick Start

### ✅ **Recommended: Safe Start Script** (Auto-handles port conflicts)
```bash
./start.sh
# or
npm run start:safe
```

### Standard Start (also auto-fixes ports)
```bash
npm start
# or
node server.js
```

### Clean Start (kills port then starts)
```bash
npm run start:clean
```

### Custom Port
```bash
PORT=4001 node server.js
```

## 🛡️ Port Conflict Protection

**This server now has MULTIPLE layers of protection against port conflicts:**

1. **Safe Start Script** (`./start.sh`) - Kills conflicting processes before starting
2. **Auto-free in server.js** - Server automatically tries to free the port on startup
3. **npm prestart hook** - Kills port before `npm start`
4. **Helpful error messages** - If all else fails, clear instructions are shown

**You should NEVER see port conflicts again!**

If you somehow still get an error:
```bash
# Manual fix
lsof -ti:4000 | xargs kill -9

# Or find what's using it
lsof -i:4000
```

## Environment Variables

Create a `.env` file with:
```
PORT=4000
OCRSPACE_API_KEY=your_api_key_here
```

## Server Features

- ✅ Automatic port conflict detection
- ✅ Helpful error messages with solutions
- ✅ Graceful shutdown handling (Ctrl+C)
- ✅ OCR verification for ID and address documents
- ✅ Income document verification

## API Endpoints

- `POST /kyc/verify` - Verify ID or address proof documents
- `POST /income/verify` - Verify income documents (salary slips, tax returns, bank statements)
- `GET /test` - Health check endpoint

