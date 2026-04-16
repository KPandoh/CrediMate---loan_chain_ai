# CrediMate - AI-Powered Credit Scoring Platform

CrediMate is a revolutionary loan automation platform that combines artificial intelligence with blockchain security to provide instant credit scoring and loan approvals. Our platform offers a seamless experience for borrowers while ensuring secure, transparent transactions.

## Features

- 🧠 **AI-Powered Analysis**: Advanced machine learning algorithms analyze financial profiles for accurate credit scoring
- 🔒 **Blockchain Security**: Data secured using decentralized blockchain technology
- ⚡ **Instant Decisions**: Loan approval decisions in minutes, not days
- 📄 **Smart KYC**: OCR-powered document verification for automatic data extraction
- 💰 **Flexible Loans**: Personalized loan offers based on credit scores
- 📊 **Risk Assessment**: Transparent risk scoring for loan eligibility

## Tech Stack

### Frontend
- React 18 with TypeScript
- Vite for fast development
- Tailwind CSS for styling
- shadcn/ui components
- React Router for navigation
- TanStack Query for data fetching
- Supabase for backend services

### Backend
- Node.js with Express
- MongoDB with Mongoose
- TypeScript
- JSON Web Tokens for authentication
- Tesseract OCR for document processing

## Getting Started

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- MongoDB instance

### Installation

1. Clone the repository:
```bash
git clone https://github.com/your-username/loan-chain-ai.git
cd loan-chain-ai
```

2. Install all dependencies:
```bash
# Frontend
npm install

# Main Backend
cd backend
npm install
cd ..

# KYC Backend
cd kyc-backend
npm install
cd ..
```

3. Set up environment variables:
- Copy `.env.example` to `.env.local` in the root directory.
- Copy `backend/.env.example` to `backend/.env`.
- Copy `kyc-backend/.env.example` to `kyc-backend/.env`.
- Fill in the required values (Supabase, MongoDB, OCR API).

### Database Setup

#### Supabase
Follow the detailed [Supabase Setup Guide](./SUPABASE_SETUP.md) to set up your authentication, database tables, and storage buckets.

#### MongoDB
Ensure you have MongoDB installed and running locally, or provide a connection string in `backend/.env`.

### Running the Application

You need to run three separate services:

#### 1. Frontend 
```bash
npm run dev
```

#### 2. Main Backend
```bash
cd backend
npm run dev
```

#### 3. KYC Backend
```bash
cd kyc-backend
npm start
```

#### Production Build
```bash
# Frontend
npm run build

# Backend
cd backend
npm run build
npm start
```

## Deployment

### Frontend (Vercel)
1. Push your code to GitHub.
2. Connect your repository to [Vercel](https://vercel.com).
3. Add the following Environment Variables in Vercel:
   - `VITE_SUPABASE_URL`: Your Supabase Project URL.
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: Your Supabase Anon Key.
   - `VITE_KYC_API_URL`: The URL of your deployed KYC Backend (see below).

### KYC Backend (Render)
1. Create a new "Web Service" on [Render](https://render.com).
2. Connect your repository.
3. Set the **Root Directory** to `kyc-backend`.
4. Set the **Build Command** to `npm install`.
5. Set the **Start Command** to `node server.js`.
6. Add the following Environment Variables in Render:
   - `OCRSPACE_API_KEY`: Your OCR.space API key.
   - `FRONTEND_URL`: Your Vercel frontend URL (to allow CORS).

### Main Backend (Render)
1. Create another "Web Service" on Render.
2. Set the **Root Directory** to `backend`.
3. Set the **Build Command** to `npm install && npm run build`.
4. Set the **Start Command** to `npm start`.
5. Add the following Environment Variables:
   - `MONGO_URI`: Your MongoDB connection string (from MongoDB Atlas).
   - `SUPABASE_URL`: Your Supabase Project URL.
   - `SUPABASE_ANON_KEY`: Your Supabase Anon Key.
   - `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase Service Role Key.
   - `PORT`: 5000 (Render will override this, but good to have a default).

## Project Structure

```
loan-chain-ai/
├── backend/           # Express.js backend API
│   ├── src/
│   │   ├── config/    # Database and app configuration
│   │   ├── middleware/# Authentication and logging middleware
│   │   ├── models/    # MongoDB data models
│   │   ├── routes/    # API route definitions
│   │   ├── services/  # Business logic and external services
│   │   └── index.ts   # Entry point
│   └── ...
├── src/               # React frontend
│   ├── components/    # Reusable UI components
│   ├── hooks/         # Custom React hooks
│   ├── integrations/  # Third-party service integrations
│   ├── lib/           # Utility functions
│   ├── pages/         # Page components
│   ├── App.tsx        # Main application component
│   └── main.tsx       # Entry point
├── supabase/          # Supabase migrations
└── ...
```

## Available Scripts

### Frontend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

### Backend
- `npm run dev` - Start development server with auto-reload
- `npm run build` - Compile TypeScript to JavaScript
- `npm start` - Start production server

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Contact

For support or inquiries, please open an issue on GitHub.
