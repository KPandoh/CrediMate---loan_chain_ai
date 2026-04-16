# Complete Supabase Setup Guide

Follow these steps to set up Supabase for your ChainLend application.

## Step 1: Create a Supabase Account & Project

1. Go to https://supabase.com
2. Click **"Start your project"** or **"Sign in"**
3. Sign up with GitHub, Google, or email
4. Click **"New Project"**
5. Fill in:
   - **Name**: `chainlend` (or any name you prefer)
   - **Database Password**: Create a strong password (save it somewhere safe!)
   - **Region**: Choose closest to you
   - **Pricing Plan**: Free tier is fine for development
6. Click **"Create new project"**
7. Wait 2-3 minutes for the project to be set up

## Step 2: Get Your API Credentials

1. In your Supabase project dashboard, click **Settings** (gear icon) in the left sidebar
2. Click **API** in the settings menu
3. You'll see two important values:

   **Project URL** (looks like: `https://xxxxxxxxxxxxx.supabase.co`)
   - Copy this entire URL

   **anon public** key (a long string starting with `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`)
   - Click the **"Reveal"** button if it's hidden
   - Copy this entire key

## Step 3: Add Credentials to Your Project

1. Open your project in a code editor
2. Open the `.env.local` file in the root directory
3. Add these two lines (replace with your actual values):

```bash
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key-here
VITE_KYC_API_URL=http://localhost:4001
```

**Example:**
```bash
VITE_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3AiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTYzODk2NzI5MCwiZXhwIjoxOTU0NTQzMjkwfQ.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_KYC_API_URL=http://localhost:4001
```

4. **Save the file**

## Step 4: Set Up the Database Schema

1. In your Supabase dashboard, click **SQL Editor** in the left sidebar
2. Click **"New query"**
3. Copy the entire contents of `supabase/migrations/20251203074801_3f3b11c4-10fc-4174-a3d0-246bf45481ac.sql`
4. Paste it into the SQL Editor
5. Click **"Run"** (or press Cmd/Ctrl + Enter)
6. You should see "Success. No rows returned"

## Step 5: Set Up Row Level Security (RLS) Policies

Run these SQL commands in the SQL Editor to allow users to access their own data:

```sql
-- Allow users to read their own profile
CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Allow users to update their own profile
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Allow users to insert their own profile
CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Allow users to view their own KYC documents
CREATE POLICY "Users can view own KYC documents"
ON public.kyc_documents FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Allow users to insert their own KYC documents
CREATE POLICY "Users can insert own KYC documents"
ON public.kyc_documents FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Allow users to update their own KYC documents
CREATE POLICY "Users can update own KYC documents"
ON public.kyc_documents FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Allow users to delete their own KYC documents
CREATE POLICY "Users can delete own KYC documents"
ON public.kyc_documents FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Allow users to view their own financial details
CREATE POLICY "Users can view own financial details"
ON public.financial_details FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Allow users to insert their own financial details
CREATE POLICY "Users can insert own financial details"
ON public.financial_details FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Allow users to update their own financial details
CREATE POLICY "Users can update own financial details"
ON public.financial_details FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Allow users to view their own loan applications
CREATE POLICY "Users can view own loan applications"
ON public.loan_applications FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Allow users to insert their own loan applications
CREATE POLICY "Users can insert own loan applications"
ON public.loan_applications FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Allow users to view their own user roles
CREATE POLICY "Users can view own roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (auth.uid() = user_id);
```

## Step 6: Configure Authentication

1. In Supabase dashboard, click **Authentication** in the left sidebar
2. Click **Providers**
3. Make sure **Email** is enabled
4. (Optional) Under **Email Auth**, you can:
   - **Disable "Confirm email"** if you want users to login immediately without email confirmation
   - Or keep it enabled for better security

## Step 7: Set Up Storage for Documents

1. Click **Storage** in the left sidebar
2. Click **"Create a new bucket"**
3. Name it: `documents`
4. Make it **Private** (not public)
5. Click **"Create bucket"**
6. Click on the `documents` bucket
7. Go to **Policies** tab
8. Click **"New Policy"** → **"For full customization"**
9. Add this policy:

```sql
-- Allow users to upload their own files
CREATE POLICY "Users can upload own files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'documents' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to read their own files
CREATE POLICY "Users can read own files"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'documents' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to delete their own files
CREATE POLICY "Users can delete own files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'documents' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);
```

## Step 8: Restart Your Dev Server

1. Stop your current dev server (Ctrl+C or Cmd+C)
2. Start it again:
   ```bash
   npm run dev
   ```

## Step 9: Test It!

1. Go to your app: `http://localhost:5173` (or whatever port Vite shows)
2. Click **"Sign Up"** or go to `/auth?mode=signup`
3. Create a test account
4. You should be able to log in!

## Troubleshooting

### "Authentication is not configured" error?
- Make sure `.env.local` file exists in the root directory
- Make sure variable names start with `VITE_`
- Restart your dev server after editing `.env.local`
- Check that there are no extra spaces or quotes around the values

### "Invalid API key" error?
- Double-check you copied the **anon public** key (not the service_role key)
- Make sure there are no extra spaces or line breaks

### Can't create account?
- Check Supabase dashboard → Authentication → Users to see if the user was created
- Check the browser console (F12) for detailed error messages
- Make sure email provider is enabled in Supabase

### Database errors?
- Make sure you ran the migration SQL in Step 4
- Check Supabase dashboard → Table Editor to see if tables were created
- Make sure RLS policies were created in Step 5

## Need Help?

Check the browser console (F12 → Console tab) for detailed error messages. The app will now show helpful error messages if something is wrong!



