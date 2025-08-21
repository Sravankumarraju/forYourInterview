# Google OAuth Setup Instructions

This guide will help you set up Google OAuth authentication for the Cluely Interview Assistant.

## Prerequisites

- Google account
- Access to Google Cloud Console

## Step-by-Step Setup

### 1. Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click on the project dropdown at the top of the page
3. Click "New Project"
4. Enter a project name (e.g., "Cluely Interview Assistant")
5. Click "Create"

### 2. Enable Google+ API

1. In the Google Cloud Console, navigate to "APIs & Services" > "Library"
2. Search for "Google+ API"
3. Click on "Google+ API" from the results
4. Click "Enable"

### 3. Create OAuth 2.0 Credentials

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth 2.0 Client IDs"
3. If prompted, configure the OAuth consent screen:
   - Choose "External" user type
   - Fill in the required fields:
     - App name: "Cluely Interview Assistant"
     - User support email: Your email
     - Developer contact information: Your email
   - Click "Save and Continue"
   - Skip the "Scopes" section for now
   - Add test users if needed
   - Click "Save and Continue"

4. Back to creating OAuth 2.0 Client ID:
   - Application type: **Desktop application**
   - Name: "Cluely Interview Assistant"
   - Click "Create"

### 4. Configure Authorized Redirect URIs

1. After creating the OAuth client, click on it to edit
2. In the "Authorized redirect URIs" section, add:
   ```
   http://localhost:3000/callback
   ```
3. Click "Save"

### 5. Download Credentials

1. Click the download button (⬇️) next to your OAuth 2.0 Client ID
2. This will download a JSON file with your credentials
3. Open the JSON file and note down:
   - `client_id`
   - `client_secret`

### 6. Update Application Configuration

1. Open `main.js` in your project
2. Find these lines:
   ```javascript
   const GOOGLE_CLIENT_ID = 'your-google-client-id.apps.googleusercontent.com';
   const GOOGLE_CLIENT_SECRET = 'your-google-client-secret';
   ```
3. Replace with your actual credentials:
   ```javascript
   const GOOGLE_CLIENT_ID = 'your-actual-client-id.apps.googleusercontent.com';
   const GOOGLE_CLIENT_SECRET = 'your-actual-client-secret';
   ```

### 7. Install Dependencies

Run the following command in your project directory:
```bash
npm install express googleapis
```

### 8. Test the Setup

1. Start the application:
   ```bash
   npm start
   ```
2. Click "Continue with Google" on the login screen
3. You should be redirected to Google's authentication page
4. After successful authentication, you'll be redirected back to the app

## Troubleshooting

### Common Issues

1. **"redirect_uri_mismatch" error**
   - Ensure the redirect URI in Google Console exactly matches: `http://localhost:3000/callback`
   - Check for trailing slashes or typos

2. **"invalid_client" error**
   - Verify your Client ID and Client Secret are correct
   - Make sure there are no extra spaces or characters

3. **"access_blocked" error**
   - Your app might need to go through Google's verification process
   - For development, add your email as a test user in the OAuth consent screen

4. **Port 3000 already in use**
   - Change the port in both `main.js` and Google Console redirect URI
   - Update the `REDIRECT_URI` constant in `main.js`

### Development vs Production

For development:
- Use `http://localhost:3000/callback` as redirect URI
- Add test users in OAuth consent screen

For production:
- Use your actual domain: `https://yourdomain.com/callback`
- Complete the OAuth consent screen verification process
- Update the redirect URI in both Google Console and your application

## Security Notes

- Never commit your actual Client ID and Client Secret to version control
- Consider using environment variables for production deployments
- The current implementation stores credentials in the main process - consider more secure storage for production

## Additional Resources

- [Google OAuth 2.0 Documentation](https://developers.google.com/identity/protocols/oauth2)
- [Google Cloud Console](https://console.cloud.google.com/)
- [OAuth 2.0 Scopes for Google APIs](https://developers.google.com/identity/protocols/oauth2/scopes)
