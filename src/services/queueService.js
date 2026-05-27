const { Queue } = require('bullmq');
const Redis = require('ioredis');

// Default local Redis connection
const redisOptions = {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: process.env.REDIS_PORT || 6379,
    maxRetriesPerRequest: null,
    retryStrategy(times) {
        if (times > 3) {
            console.log('Redis is offline. Background features will not work until Redis is started.');
            return null;
        }
        return Math.min(times * 100, 3000);
    }
};

const connection = new Redis(redisOptions);
connection.on('error', () => {}); // Suppress console spam

const messageQueue = new Queue('messageQueue', { connection });
const campaignQueue = new Queue('campaignQueue', { connection });

const addMessageJob = async (jobData, delayInMs = 0) => {
    return await messageQueue.add('sendMessage', jobData, {
        delay: delayInMs,
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 1000,
        },
    });
};

const addCampaignJob = async (jobData) => {
    return await campaignQueue.add('startCampaign', jobData);
};

module.exports = {
    connection,
    messageQueue,
    campaignQueue,
    addMessageJob,
    addCampaignJob,
};
