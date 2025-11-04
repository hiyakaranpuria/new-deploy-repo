# Firebase Deployment Guide

## Prerequisites

1. **Install Firebase CLI**

   ```bash
   npm install -g firebase-tools
   ```

2. **Login to Firebase**

   ```bash
   firebase login
   ```

3. **Initialize Firebase (if not already done)**
   ```bash
   firebase init
   ```

## Environment Setup

### 1. Set Environment Variables

Firebase Functions uses a different approach for environment variables. Set them using:

```bash
# Set MongoDB URI
firebase functions:config:set mongodb.uri="your-mongodb-connection-string"

# Set JWT Secret
firebase functions:config:set jwt.secret="your-jwt-secret-key"

# Set Client URL
firebase functions:config:set client.url="https://your-frontend-domain.com"

# View current config
firebase functions:config:get
```

### 2. Install Dependencies

Navigate to the functions directory and install dependencies:

```bash
cd functions
npm install
```

## Deployment Steps

### 1. Deploy Functions

```bash
# Deploy all functions
firebase deploy --only functions

# Deploy specific function
firebase deploy --only functions:api
```

### 2. Test Deployment

After deployment, your API will be available at:

```
https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/api
```

### 3. Update Frontend Configuration

Update your frontend to use the new Firebase Functions URL:

```javascript
// In your frontend config
const API_BASE_URL =
  "https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/api";
```

## Important Notes

### 1. File Uploads

- Firebase Functions have limitations with file storage
- Consider using Firebase Storage for file uploads
- Update the upload routes to use Firebase Storage SDK

### 2. Cold Starts

- Firebase Functions may have cold start delays
- Consider using Firebase Functions 2nd gen for better performance

### 3. CORS Configuration

- The current setup allows all origins (`origin: true`)
- For production, specify exact origins for security

### 4. Database Connection

- MongoDB connection is handled per function invocation
- Connection pooling is implemented to avoid reconnection overhead

## Production Optimizations

### 1. Use Firebase Storage for Files

```javascript
const admin = require("firebase-admin");
admin.initializeApp();

// In your upload routes
const bucket = admin.storage().bucket();
const file = bucket.file(`uploads/${filename}`);
await file.save(req.file.buffer);
```

### 2. Environment-Specific Configuration

```bash
# Development
firebase functions:config:set env.mode="development"

# Production
firebase functions:config:set env.mode="production"
```

### 3. Enable CORS for Specific Domains

```javascript
app.use(
  cors({
    origin: [
      "https://your-production-domain.com",
      "https://your-staging-domain.com",
    ],
    credentials: true,
  })
);
```

## Monitoring and Logs

### View Logs

```bash
firebase functions:log
```

### Monitor Performance

- Use Firebase Console to monitor function performance
- Set up alerts for errors and performance issues

## Troubleshooting

### Common Issues

1. **Environment Variables Not Working**

   - Use `firebase functions:config:get` to verify
   - Redeploy after setting new config

2. **MongoDB Connection Issues**

   - Ensure MongoDB URI is correctly set
   - Check MongoDB Atlas IP whitelist (allow 0.0.0.0/0 for Firebase Functions)

3. **CORS Errors**

   - Verify CORS configuration in index.js
   - Check if frontend URL is correct

4. **Cold Start Timeouts**
   - Increase function timeout in firebase.json
   - Consider using Firebase Functions 2nd gen

### Firebase.json Configuration

```json
{
  "functions": {
    "runtime": "nodejs18",
    "timeout": "60s",
    "memory": "512MB"
  }
}
```

## Security Considerations

1. **JWT Secret**: Use a strong, unique JWT secret
2. **Database Access**: Restrict MongoDB access to necessary IPs
3. **CORS**: Configure specific origins for production
4. **Rate Limiting**: Monitor and adjust rate limits as needed
5. **Input Validation**: Ensure all inputs are properly validated and sanitized

## Cost Optimization

1. **Function Timeout**: Set appropriate timeouts to avoid unnecessary charges
2. **Memory Allocation**: Use minimum required memory (128MB-512MB)
3. **Cold Start Reduction**: Consider keeping functions warm for high-traffic endpoints

## Next Steps

1. Test all endpoints after deployment
2. Update frontend configuration
3. Set up monitoring and alerts
4. Configure production environment variables
5. Implement Firebase Storage for file uploads
6. Set up CI/CD pipeline for automated deployments
