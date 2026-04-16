# Authentication Setup Guide

## Issue: Cannot Login or Create Account

If you're seeing authentication errors, it's because Supabase credentials are not configured.

## Quick Fix Steps:

### 1. Get Your Supabase Credentials

If you don't have a Supabase project yet:
1. Go to https://supabase.com
2. Sign up or log in
3. Create a new project
4. Wait for the project to finish setting up

### 2. Find Your Credentials

In your Supabase project dashboard:
1. Go to **Settings** → **API**
2. Copy these values:
   - **Project URL** (looks like: `https://xxxxx.supabase.co`)
   - **anon/public key** (a long string starting with `eyJ...`)

### 3. Create `.env.local` File

In the root directory of your project (`/Users/namanbansal/code/loan-chain-ai/`), create a file named `.env.local`:

```bash
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key-here
```

**Important:** Replace `your-project-id` and `your-anon-key-here` with your actual values!

### 4. Restart Your Dev Server

After creating/updating `.env.local`:
1. Stop your dev server (Ctrl+C)
2. Start it again: `npm run dev`

### 5. Enable Email Auth in Supabase

In your Supabase dashboard:
1. Go to **Authentication** → **Providers**
2. Make sure **Email** provider is enabled
3. (Optional) Disable "Confirm email" if you want users to login immediately without email confirmation

### 6. Test Authentication

Try creating a new account or logging in. You should now see proper error messages if something goes wrong.

## Troubleshooting

### Still seeing "Authentication is not configured"?
- Make sure `.env.local` file exists in the root directory
- Make sure variable names start with `VITE_`
- Restart your dev server after creating/editing `.env.local`
- Check browser console for any errors

### "Invalid email or password"?
- Make sure the user exists in Supabase
- Check Supabase dashboard → Authentication → Users
- Try creating a new account first

### Email confirmation required?
- Check Supabase dashboard → Authentication → Settings
- Look for "Enable email confirmations" setting
- If enabled, users need to click the confirmation link in their email

## Need Help?

Check the browser console (F12) for detailed error messages. The improved error handling will now show you exactly what's wrong!

