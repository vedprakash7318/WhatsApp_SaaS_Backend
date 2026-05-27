const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

async function getLogs() {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/saas_whatsapp');
    const Log = require('./src/models/Log');
    const Campaign = require('./src/models/Campaign');
    const Template = require('./src/models/Template');

    const logs = await Log.find().sort({ createdAt: -1 }).limit(5);
    console.log("Last 5 Logs:");
    for (let l of logs) {
        console.log(`- Status: ${l.status}, Phone: ${l.phoneNumber}, Error: ${l.error}, Time: ${l.createdAt}`);
        if (l.campaignId) {
            const camp = await Campaign.findById(l.campaignId).populate('templateId');
            if (camp) {
                console.log(`  Campaign: ${camp.name}, Template: ${camp.templateId ? camp.templateId.name : 'N/A'}`);
                if (camp.templateId) {
                    console.log(`  Template content: ${camp.templateId.content}, MediaUrl: ${camp.templateId.mediaUrl}, Buttons: ${camp.templateId.buttons.length}`);
                }
            }
        }
    }
    process.exit(0);
}
getLogs();
