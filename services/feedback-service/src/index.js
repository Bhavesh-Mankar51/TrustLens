import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import feedbackRoutes from './routes/feedback.js';

const app = express();
const PORT = process.env.PORT || 3003;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'feedback-service' }));
app.use('/api/feedback', feedbackRoutes);

app.use((err, req, res, _next) => {
  console.error('[Feedback] Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`[Feedback Service] Listening on port ${PORT}`);
});
