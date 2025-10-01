import { Queue } from 'bullmq';

const connection = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PWD,
};

const webhookQueue = new Queue('webhook-forward', { connection });

export const addWebhookJob = async (jobData) => {
  try {
    const job = await webhookQueue.add('webhook', jobData, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 3000 },
      removeOnComplete: 100,
      removeOnFail: 50,
    });
    return { success: true, jobId: job.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
};
