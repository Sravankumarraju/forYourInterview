# Activation System Test Guide

## 🚀 Testing the New Activation System

### What We've Implemented:
1. **Activation Window** - Beautiful UI for entering activation codes
2. **Code Validation** - Simulated backend validation (LLM-XXXX-XXXX-XXXX-XXXX format)
3. **Trial Mode** - Skip activation for limited usage
4. **Usage Tracking** - Monitor API calls and credit consumption
5. **Persistent Storage** - Activation status saved locally

### Test Steps:

#### 1. First Launch Test
```bash
npm start
```
- Main window should appear first
- After 2 seconds, activation window should pop up
- Activation window should be modal and centered

#### 2. Valid Activation Code Test
**Test Code**: `LLM-TEST-1234-5678-ABCD`
- Enter the test code in the activation window
- Code should auto-format with dashes as you type
- Click "Activate Account"
- Should show success message and close activation window
- Restart app - activation window should NOT appear (already activated)

#### 3. Invalid Code Test
**Test Code**: `INVALID-CODE`
- Enter invalid code
- Should show error message with red styling
- Input field should shake animation
- Try again with valid code

#### 4. Skip/Trial Mode Test
- Launch fresh app (delete activation.json from user data if needed)
- Click "Skip for Now" button
- Should show confirmation dialog
- Click "Continue in Trial Mode"
- App should work with limited features
- Restart app - should remember trial mode

#### 5. Code Formatting Test
- Type: `LLMTEST12345678ABCD`
- Should auto-format to: `LLM-TEST-1234-5678-ABCD`
- Paste test: Copy `LLMTEST12345678ABCD` and paste
- Should format correctly

#### 6. External Link Test
- Click "Get one from our website" link
- Should open https://foryourinterview.com/pricing in browser

### Expected Behaviors:

#### ✅ Success Cases:
- Activation window appears on first launch
- Valid codes are accepted and stored
- Trial mode works as fallback
- Activation persists between app restarts
- Usage tracking increments properly

#### ❌ Error Cases:
- Invalid code formats rejected
- Network errors handled gracefully
- Window close/cancel handled properly

### File Locations:
- **Activation Data**: `%APPDATA%/for-your-interview/activation.json` (Windows)
- **Activation Data**: `~/Library/Application Support/for-your-interview/activation.json` (macOS)

### Debug Tips:
1. **Clear Activation**: Delete `activation.json` to reset activation state
2. **Console Logs**: Check DevTools console for activation events
3. **Network**: Currently simulated - no real API calls yet

### Next Integration Steps:
1. **Usage Tracking**: Integrate with existing AI API calls in renderer.js
2. **UI Updates**: Show activation status in main window
3. **Limits**: Enforce usage limits based on activation status
4. **Backend**: Replace simulation with real API calls

---

## 🎯 Ready to Test!
