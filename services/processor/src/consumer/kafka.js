import { Kafka } from 'kafkajs';

const kafka = new Kafka({
  clientId: 'processor',
  brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
  retry: {
    initialRetryTime: 300,
    retries: 15,
  },
});

export async function createConsumer(groupId, topic, onMessage) {
  const consumer = kafka.consumer({
    groupId,
    sessionTimeout: 30000,
    heartbeatInterval: 3000,
  });

  await consumer.connect();
  await consumer.subscribe({ topic, fromBeginning: false });

  console.log(`[Kafka] Consumer ready | group=${groupId} topic=${topic}`);

  await consumer.run({
    eachMessage: async ({ message, partition }) => {
      const raw = message.value?.toString();
      if (!raw) return;
      try {
        const txn = JSON.parse(raw);
        await onMessage(txn);
      } catch (err) {
        console.error('[Kafka] Message processing error:', err.message);
      }
    },
  });

  return consumer;
}
