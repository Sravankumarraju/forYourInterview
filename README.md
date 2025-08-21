# For Your Interview: AI-Powered Interview Assistant

<div align="center">

![For Your Interview Logo](ForYourInterview.png)

**A transparent overlay Electron application for real-time AI assistance during live interviews**

[![Electron](https://img.shields.io/badge/Electron-27.0.0-47848F?style=flat&logo=electron)](https://electronjs.org/)
[![Node.js](https://img.shields.io/badge/Node.js-16+-339933?style=flat&logo=node.js)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)](https://github.com/electron/electron)

</div>

## 🎯 Overview

For Your Interview is a sophisticated AI-powered interview assistant that provides real-time support during job interviews. The application creates a transparent, always-on-top overlay window that can capture audio questions and generate intelligent responses based on your resume using advanced AI models.

### ✨ Key Features

- **🔍 Transparent Overlay Interface**: See-through window that stays on top of all applications
- **🎤 Voice-to-Text Transcription**: Real-time audio capture and transcription
- **🤖 Dual AI Provider Support**: OpenAI (GPT-3.5 + Whisper) and Google Gemini Pro
- **📄 Multi-Format Resume Upload**: Support for PDF, DOC, DOCX, and TXT files
- **⚡ Real-time Processing**: Instant transcription and response generation
- **🔒 Privacy & Security**: No data persistence, encrypted API handling
- **🎮 Intuitive Controls**: Drag-and-drop, keyboard shortcuts, visual feedback
- **🌐 Cross-Platform**: Windows, macOS, and Linux support

## 🚀 Quick Start

### Prerequisites

- **Node.js 16+** and npm
- **Microphone access** permissions
- **API keys** for OpenAI or Google Gemini

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd forYourInterview
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Run the application**
   ```bash
   npm start
   ```

### First-Time Setup

1. **Launch the application**
2. **Select AI Provider**: Choose between OpenAI or Gemini
3. **Enter API Key**: Input your API key for the selected provider
4. **Upload Resume**: 
   - Click the upload area or drag & drop your resume file
   - Supported formats: PDF, DOC, DOCX, TXT
   - Or paste resume text directly
5. **Start Interview**: Click "Start Interview" to enter interview mode

## 🎮 How to Use

### Interview Mode

1. **Position the Overlay**: Drag the window to your preferred screen location
2. **Record Questions**: 
   - Click the microphone button 🎤
   - Or press **Spacebar** to start/stop recording
3. **Get AI Responses**: The AI will analyze the question with your resume context and provide relevant answers
4. **Toggle Overlay Mode**: Click the green button to enable transparent pass-through mode

### Keyboard Shortcuts

- **Ctrl/Cmd + Shift + O**: Show/Hide application window
- **Spacebar**: Start/Stop recording (in interview mode)
- **Escape**: Return to settings (from interview mode)

## 🔧 Configuration

### AI Providers

#### OpenAI Setup
1. Get your API key from [OpenAI Platform](https://platform.openai.com/api-keys)
2. Select "OpenAI (GPT-3.5 + Whisper)" in the provider dropdown
3. Enter your API key

**Features:**
- Whisper API for high-quality speech transcription
- GPT-3.5 Turbo for intelligent response generation
- Robust error handling

#### Google Gemini Setup
1. Get your API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Select "Google Gemini Pro" in the provider dropdown
3. Enter your API key

**Features:**
- Google Speech-to-Text for transcription
- Gemini Pro for advanced language understanding
- Optimized audio processing

### Resume Upload Options

#### File Upload
- **PDF Files**: Automatic text extraction using pdf-parse
- **Word Documents**: Support for .doc and .docx files
- **Text Files**: Direct text file reading
- **Drag & Drop**: Simply drag files onto the upload area

#### Manual Entry
- Paste resume content directly into the text area
- Supports formatted text with line breaks
- Real-time character count and validation

## 🏗️ Technical Architecture

### Frontend (Renderer Process)
- **Modern UI**: Glassmorphism design with backdrop blur effects
- **Audio Processing**: MediaRecorder API with WebM format
- **Real-time Feedback**: Status indicators and visual cues
- **Responsive Design**: Optimized for different screen sizes

### Backend (Main Process)
- **Electron Framework**: Cross-platform desktop application
- **IPC Communication**: Secure renderer-main process bridge
- **File Processing**: Multi-format document parsing
- **Window Management**: Transparency, overlay modes, global shortcuts

### Security Features
- **API Key Protection**: In-memory storage only
- **Screen Recording Protection**: Prevents unauthorized capture
- **Process Isolation**: Secure IPC communication
- **Content Security**: No external script execution

## 📁 Project Structure

```
forYourInterview/
├── main.js              # Electron main process & window management
├── renderer.js          # Frontend logic & AI integrations
├── preload.js           # Secure IPC bridge
├── index.html           # Modern glassmorphism UI
├── package.json         # Project configuration & dependencies
├── build.sh             # Cross-platform build script
├── TODO.md              # Development progress tracker
├── README.md            # This documentation
├── ForYourInterview.png # Main application logo
├── icon.icns            # macOS application icon
├── icon.ico             # Windows application icon
└── favicon.png          # Web favicon & logo
```

## 🔨 Development

### Development Mode
```bash
npm run dev
```

### Building for Distribution

#### Build for Current Platform
```bash
./build.sh
```

#### Build for Specific Platforms
```bash
./build.sh --win      # Windows
./build.sh --mac      # macOS
./build.sh --linux    # Linux
./build.sh --all      # All platforms
```

#### Manual Build Commands
```bash
npm run build-win     # Windows installer
npm run build-mac     # macOS DMG
npm run build-linux   # Linux AppImage
```

### Development Dependencies
- **Electron 27.0.0**: Main framework
- **electron-builder**: Cross-platform packaging
- **pdf-parse**: PDF text extraction
- **mammoth**: Word document processing

## 🔒 Privacy & Security

### Data Handling
- **No Local Storage**: Sensitive data is never saved to disk
- **Memory-Only Processing**: API keys stored in memory during session
- **Secure Transmission**: All API calls use HTTPS encryption
- **No Telemetry**: No usage data collection or tracking

### Security Measures
- **Content Protection**: Screen recording prevention
- **Process Isolation**: Sandboxed renderer process
- **Input Validation**: Sanitized user inputs
- **API Rate Limiting**: Responsible API usage

## 🚧 Known Limitations

- **Internet Required**: Needs active internet connection for AI processing
- **API Costs**: Usage depends on your AI provider's pricing
- **Audio Quality**: Performance depends on microphone quality
- **Language Support**: Currently optimized for English interviews

## 🛠️ Troubleshooting

### Common Issues

#### Microphone Not Working
- Check system microphone permissions
- Ensure microphone is not used by other applications
- Try restarting the application

#### API Errors
- Verify API key is correct and active
- Check internet connection
- Ensure sufficient API credits/quota

#### File Upload Issues
- Verify file format is supported (PDF, DOC, DOCX, TXT)
- Check file is not corrupted or password-protected
- Try converting to plain text format

#### Build Issues
- Ensure Node.js 16+ is installed
- Clear node_modules and reinstall: `rm -rf node_modules && npm install`
- Check platform-specific build requirements

### Getting Help

1. Check the [Issues](https://github.com/your-username/forYourInterview/issues) page
2. Review the troubleshooting section above
3. Create a new issue with detailed information

## 🤝 Contributing

We welcome contributions! Please see our contributing guidelines:

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Commit changes**: `git commit -m 'Add amazing feature'`
4. **Push to branch**: `git push origin feature/amazing-feature`
5. **Open a Pull Request**

### Areas for Contribution
- UI/UX improvements
- Additional AI provider integrations
- Performance optimizations
- Security enhancements
- Documentation improvements
- Bug fixes and testing

## 📋 Roadmap

### Phase 1: Core Improvements (Next 3 months)
- [ ] Enhanced error handling and recovery
- [ ] Performance optimizations
- [ ] Additional file format support
- [ ] Improved audio processing

### Phase 2: Advanced Features (3-6 months)
- [ ] Local AI model support
- [ ] Screen analysis capabilities
- [ ] Interview analytics and insights
- [ ] Mobile companion app

### Phase 3: Enterprise Ready (6-12 months)
- [ ] Multi-user support
- [ ] Cloud synchronization
- [ ] Advanced security features
- [ ] API marketplace integrations

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## ⚠️ Disclaimer

This tool is designed for educational and practice purposes. Users should ensure compliance with interview policies and ethical guidelines when using AI assistance tools. Always respect the interviewer's expectations and company policies regarding external assistance.

## 🙏 Acknowledgments

- **Electron Team** for the amazing cross-platform framework
- **OpenAI** for Whisper and GPT APIs
- **Google** for Gemini Pro and Speech-to-Text APIs
- **Open Source Community** for the various libraries used

---

<div align="center">

**Made with ❤️ for interview success**

[Report Bug](https://github.com/your-username/forYourInterview/issues) • [Request Feature](https://github.com/your-username/forYourInterview/issues) • [Documentation](https://github.com/your-username/forYourInterview/wiki)

</div>
