#!/bin/bash
set -e

echo "╔══════════════════════════════════════════╗"
echo "║       TrustLens — Starting Up            ║"
echo "╚══════════════════════════════════════════╝"
echo ""

if [ ! -f .env ]; then
  echo "⚠  .env not found — copying from .env.example"
  cp .env.example .env
fi

if ! grep -q "OPENAI_API_KEY=sk-" .env 2>/dev/null; then
  echo "⚠  OPENAI_API_KEY is not set in .env"
  echo "   LLM reasoning will be disabled. Set it to enable GPT-4o-mini explanations."
  echo ""
fi

if [ ! -f ml/models/xgboost_model.pkl ]; then
  echo "📊 No trained model found. Training a fresh XGBoost model..."
  cd ml
  pip install -q -r requirements.txt
  python generate_data.py
  python train.py
  cd ..
  echo "✅ Model trained and saved to ml/models/"
  echo ""
fi

echo "🧹 Cleaning up previous containers (preserving database)..."
docker compose down --remove-orphans 2>/dev/null || true
docker volume rm trustlens_kafka_data trustlens_zookeeper_data trustlens_zookeeper_log 2>/dev/null || true

echo "🐳 Starting Docker services..."
docker compose up --build -d

echo ""
echo "⏳ Waiting for services to be healthy..."
sleep 15

echo ""
echo "✅ TrustLens is running!"
echo ""
echo "  Dashboard:       http://localhost:3000"
echo "  API Gateway:     http://localhost:3001"
echo "  Processor WS:    ws://localhost:3002/ws"
echo "  Feedback API:    http://localhost:3003"
echo "  ML Service:      http://localhost:8001"
echo ""
echo "  Logs: docker compose logs -f processor"
