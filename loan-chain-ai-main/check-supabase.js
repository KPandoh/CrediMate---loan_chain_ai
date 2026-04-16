#!/usr/bin/env node

/**
 * Quick script to check if Supabase is configured correctly
 * Run with: node check-supabase.js
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

try {
  const envPath = join(__dirname, '.env.local');
  const envContent = readFileSync(envPath, 'utf-8');
  
  const hasSupabaseUrl = envContent.includes('VITE_SUPABASE_URL=');
  const hasSupabaseKey = envContent.includes('VITE_SUPABASE_PUBLISHABLE_KEY=');
  
  console.log('\n🔍 Checking Supabase Configuration...\n');
  
  if (hasSupabaseUrl && hasSupabaseKey) {
    const urlMatch = envContent.match(/VITE_SUPABASE_URL=(.+)/);
    const keyMatch = envContent.match(/VITE_SUPABASE_PUBLISHABLE_KEY=(.+)/);
    
    const url = urlMatch ? urlMatch[1].trim() : '';
    const key = keyMatch ? keyMatch[1].trim() : '';
    
    if (url && url !== 'https://your-project-id.supabase.co' && !url.includes('placeholder')) {
      console.log('✅ VITE_SUPABASE_URL is set:', url.substring(0, 30) + '...');
    } else {
      console.log('❌ VITE_SUPABASE_URL is not properly configured');
    }
    
    if (key && key.length > 50 && !key.includes('placeholder')) {
      console.log('✅ VITE_SUPABASE_PUBLISHABLE_KEY is set (length:', key.length, 'chars)');
    } else {
      console.log('❌ VITE_SUPABASE_PUBLISHABLE_KEY is not properly configured');
    }
    
    if (url && key && !url.includes('placeholder') && !key.includes('placeholder')) {
      console.log('\n✅ Supabase appears to be configured!');
      console.log('   Make sure to restart your dev server if you just added these values.\n');
    } else {
      console.log('\n⚠️  Please update your .env.local file with actual Supabase credentials.');
      console.log('   See SUPABASE_SETUP.md for detailed instructions.\n');
    }
  } else {
    console.log('❌ Supabase credentials not found in .env.local');
    console.log('\n   Please add these lines to your .env.local file:');
    console.log('   VITE_SUPABASE_URL=https://your-project-id.supabase.co');
    console.log('   VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key-here\n');
  }
} catch (error) {
  if (error.code === 'ENOENT') {
    console.log('\n❌ .env.local file not found!');
    console.log('\n   Please create a .env.local file in the root directory with:');
    console.log('   VITE_SUPABASE_URL=https://your-project-id.supabase.co');
    console.log('   VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key-here');
    console.log('   VITE_KYC_API_URL=http://localhost:4001\n');
  } else {
    console.error('Error:', error.message);
  }
}







