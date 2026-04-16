#!/bin/bash

# KYC Backend Start Script
# Automatically handles port conflicts - GUARANTEED to work

PORT=${PORT:-4000}
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 Starting KYC Backend Server...${NC}"

cd "$SCRIPT_DIR"

# Function to kill processes on port
free_port() {
    local port=$1
    local pids=$(lsof -ti:$port 2>/dev/null)
    
    if [ ! -z "$pids" ]; then
        echo -e "${YELLOW}⚠️  Port $port is in use by process(es): $pids${NC}"
        echo -e "${YELLOW}🔄 Freeing up port $port...${NC}"
        
        # Try graceful kill first
        kill $pids 2>/dev/null
        sleep 0.5
        
        # Force kill if still running
        if lsof -ti:$port >/dev/null 2>&1; then
            echo -e "${YELLOW}   Force killing process(es)...${NC}"
            kill -9 $pids 2>/dev/null
            sleep 0.5
        fi
        
        # Verify port is free
        if ! lsof -ti:$port >/dev/null 2>&1; then
            echo -e "${GREEN}✅ Port $port is now free${NC}"
            return 0
        else
            echo -e "${RED}❌ Could not free port $port${NC}"
            return 1
        fi
    else
        echo -e "${GREEN}✅ Port $port is free${NC}"
        return 0
    fi
}

# Always free the port before starting
free_port $PORT

# Additional check: try a few times if needed
for i in {1..3}; do
    if ! lsof -ti:$PORT >/dev/null 2>&1; then
        break
    fi
    if [ $i -lt 3 ]; then
        echo -e "${YELLOW}   Retry $i/3...${NC}"
        sleep 1
        free_port $PORT
    fi
done

# Final check before starting
if lsof -ti:$PORT >/dev/null 2>&1; then
    echo -e "${RED}❌ ERROR: Could not free port $PORT after multiple attempts${NC}"
    echo -e "${RED}   Please run manually: lsof -ti:$PORT | xargs kill -9${NC}"
    exit 1
fi

# Start the server (server.js will also try to free port as backup)
echo -e "${GREEN}✅ Starting server on port $PORT...${NC}"
exec node server.js

