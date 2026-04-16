# Security Measures for Document Uploads

This document outlines all security measures implemented to protect sensitive user documents (bank details, salary slips, KYC documents).

## 🔒 Security Features Implemented

### 1. **File Validation**
- **File Size Limits**: Maximum 10MB per file
- **File Type Validation**: Only JPEG, PNG, and PDF files are accepted
- **MIME Type Checking**: Server-side validation prevents file type spoofing
- **File Extension Validation**: Prevents malicious file uploads

### 2. **Secure Storage**
- **Supabase Storage**: All files are stored in Supabase's secure cloud storage
- **Encryption at Rest**: Supabase automatically encrypts files at rest
- **Secure File Paths**: Files are stored with randomized, non-enumerable paths
- **Access Control**: Files are only accessible by authenticated users

### 3. **Access Control**
- **Authentication Required**: All upload endpoints require valid JWT tokens
- **User Isolation**: Users can only access their own documents
- **Admin Access**: Admin users have controlled access through separate endpoints
- **Row-Level Security**: Database enforces user-level access restrictions

### 4. **Rate Limiting**
- **Upload Limits**: Maximum 10 uploads per user per 15-minute window
- **Prevents Abuse**: Protects against automated attacks and DoS
- **IP-based Tracking**: Fallback rate limiting by IP address

### 5. **Data Protection**
- **No Sensitive Data in Logs**: OCR text and extracted data are sanitized before logging
- **Memory Clearing**: File buffers are cleared immediately after processing
- **Minimal Data Storage**: Only necessary extracted fields are stored, not full OCR text
- **Secure Deletion**: Files are permanently deleted from storage when removed

### 6. **Audit Logging**
- **Access Tracking**: All document access and uploads are logged
- **User Activity**: Tracks who accessed what and when
- **IP Logging**: Records IP addresses for security monitoring
- **Error Tracking**: Failed operations are logged for investigation

### 7. **Security Headers**
- **X-Frame-Options**: Prevents clickjacking attacks
- **X-Content-Type-Options**: Prevents MIME type sniffing
- **X-XSS-Protection**: Enables browser XSS protection
- **Strict-Transport-Security**: Enforces HTTPS in production

### 8. **Secure File Deletion**
- **Permanent Deletion**: Files are removed from storage, not just database
- **User Verification**: Users can only delete their own documents
- **Admin Override**: Admins can delete any user's documents securely

## 🛡️ Best Practices Followed

1. **Never log sensitive data** - OCR text, passwords, and personal information are redacted
2. **Validate on both client and server** - Defense in depth approach
3. **Use secure random filenames** - Prevents file enumeration attacks
4. **Clear memory immediately** - File buffers are zeroed after processing
5. **Limit data retention** - Only store necessary information
6. **Monitor access** - All operations are logged for security auditing

## 🔐 Environment Variables Required

Make sure these are set in your backend `.env`:

```env
JWT_SECRET=your-secret-key-here
MONGO_URI=your-mongodb-connection-string
NODE_ENV=production  # For production deployments
```

## 📋 Supabase Storage Configuration

Ensure your Supabase storage bucket has:

1. **Private Access**: Files should not be publicly accessible
2. **Row-Level Security**: Enable RLS policies on the `documents` bucket
3. **Encryption**: Supabase handles encryption at rest automatically
4. **Access Policies**: Only authenticated users can upload/access their own files

### Recommended Supabase Storage Policy:

```sql
-- Allow users to upload their own files
CREATE POLICY "Users can upload own files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'documents' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow users to read their own files
CREATE POLICY "Users can read own files"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'documents' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow users to delete their own files
CREATE POLICY "Users can delete own files"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'documents' AND auth.uid()::text = (storage.foldername(name))[1]);
```

## 🚨 Security Incident Response

If you suspect a security breach:

1. **Immediately revoke access** - Disable affected user accounts
2. **Review audit logs** - Check `getAuditLogs()` for suspicious activity
3. **Rotate secrets** - Change JWT_SECRET and other sensitive keys
4. **Notify users** - Inform affected users if personal data was compromised
5. **Review file access** - Check who accessed sensitive documents

## 📞 Security Contact

For security concerns, please contact your security team immediately.

---

**Last Updated**: December 2024
**Version**: 1.0

