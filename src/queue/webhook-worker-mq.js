import { Worker } from 'bullmq';
import axios from 'axios';
import { sendTelegramMessage } from '../middleware/custom-function-middleware.js';

const connection = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PWD,
};

const worker = new Worker('webhook-forward', async job => {
  const { destination_url, request, corporate_id, device_id, webhook_type } = job.data;
  // console.log('Processing job:', job.id, job.data);

  try {
    const response = await axios.post(destination_url, request, {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'HRIS-Webhook-Forwarder/2.0'
      },
      timeout: 15000,
      maxRedirects: 3,
      validateStatus: status => status >= 200 && status < 300
    });

    // console.log(`Webhook forwarded successfully to ${destination_url}, status: ${response.status}`);

    // Log success ke Telegram jika diinginkan
    if (process.env.LOG_SUCCESS_WEBHOOK === 'true') {
      await sendTelegramMessage(
        'WEBHOOK FORWARD SUCCESS',
        `Webhook forwarded successfully:\n\nDestination: ${destination_url}\nStatus: ${response.status}\nJob ID: ${job.id}\nCorporate ID: ${corporate_id}\nDevice ID: ${device_id}\nWebhook Type: ${webhook_type}`
      );
    }

    return {
      success: true,
      status: response.status,
      destination_url,
      jobId: job.id
    };
  } catch (error) {
    let errorType = 'UNKNOWN';
    let errorMessage = error.message;
    if (error.code === 'ECONNABORTED') {
      errorType = 'TIMEOUT';
      errorMessage = 'Request timeout after 15 seconds';
    } else if (error.code === 'ECONNREFUSED') {
      errorType = 'CONNECTION_REFUSED';
      errorMessage = 'Connection refused by server';
    } else if (error.code === 'ENOTFOUND') {
      errorType = 'DNS_ERROR';
      errorMessage = `DNS lookup failed for ${destination_url}`;
    } else if (error.response) {
      errorType = 'HTTP_ERROR';
      errorMessage = `HTTP ${error.response.status}: ${error.response.statusText}`;
    } else if (error.request) {
      errorType = 'NETWORK_ERROR';
      errorMessage = `Network error: ${error.message}`;
    }

    await sendTelegramMessage(
      'WEBHOOK FORWARD ERROR',
      `Webhook forward failed (Attempt ${job.attemptsMade || 1}/${job.opts?.attempts || 1}):\n\n` +
      `**Error Type:** ${errorType}\n` +
      `**Error Message:** ${errorMessage}\n` +
      `**Destination:** ${destination_url}\n` +
      `**Job ID:** ${job.id}\n` +
      `**Corporate ID:** ${corporate_id}\n` +
      `**Device ID:** ${device_id}\n` +
      `**Webhook Type:** ${webhook_type}\n` +
      `**Time:** ${new Date().toISOString()}`
    );
    throw new Error(`${errorType}: ${errorMessage}`);
  }
}, { connection });

// worker.on('completed', job => {
//   console.log(`Job ${job.id} completed`);
// });

// worker.on('failed', (job, err) => {
//   console.error(`Job ${job.id} failed:`, err);
// });
