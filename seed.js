const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config();

const User = require('./src/models/User');
const Contact = require('./src/models/Contact');
const Template = require('./src/models/Template');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/saas_whatsapp';

mongoose.connect(MONGODB_URI)
    .then(async () => {
        console.log('Connected to MongoDB for Seeding');

        // Clear existing test data
        await User.deleteMany({ email: 'admin@test.com' });
        await Contact.deleteMany({});
        await Template.deleteMany({});

        // 1. Create a Test User
        const hashedPassword = await bcrypt.hash('password123', 10);
        const testUser = await User.create({
            name: 'Demo Admin',
            email: 'admin@test.com',
            password: hashedPassword,
            plan: 'Pro',
            messageLimit: 10000,
            deviceLimit: 5
        });
        console.log('Created test user: admin@test.com / password123');

        // 2. Create Dummy Contacts
        const contacts = await Contact.insertMany([
            { userId: testUser._id, name: 'John Doe', phoneNumber: '919876543210', tags: ['vip', 'customers'] },
            { userId: testUser._id, name: 'Jane Smith', phoneNumber: '919876543211', tags: ['customers'] },
            { userId: testUser._id, name: 'Ravi Kumar', phoneNumber: '919876543212', tags: ['leads'] },
            { userId: testUser._id, name: 'Sarah Connor', phoneNumber: '919876543213', tags: ['vip'] },
            { userId: testUser._id, name: 'Bruce Wayne', phoneNumber: '919876543214', tags: ['leads'] },
        ]);
        console.log(`Inserted ${contacts.length} dummy contacts.`);

        // 3. Create a Dummy Template
        await Template.create({
            userId: testUser._id,
            name: 'Welcome Message',
            type: 'TEXT',
            content: 'Hello {{name}}, welcome to our premium WhatsApp SaaS Platform! We are glad to have you.'
        });
        console.log('Inserted dummy template.');

        console.log('Seeding Complete! You can now login.');
        process.exit(0);
    })
    .catch((err) => {
        console.error('MongoDB connection error. Is MongoDB running?', err);
        process.exit(1);
    });
