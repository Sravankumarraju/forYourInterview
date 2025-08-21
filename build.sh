#!/bin/bash

# Cluely-Clone Build Script
# Cross-platform build script for Electron application

echo "🚀 Starting Cluely-Clone build process..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed. Please install Node.js 16+ and try again."
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    print_error "npm is not installed. Please install npm and try again."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    print_error "Node.js version 16 or higher is required. Current version: $(node --version)"
    exit 1
fi

print_status "Node.js version: $(node --version)"
print_status "npm version: $(npm --version)"

# Install dependencies
print_status "Installing dependencies..."
if npm install; then
    print_success "Dependencies installed successfully"
else
    print_error "Failed to install dependencies"
    exit 1
fi

# Create dist directory if it doesn't exist
mkdir -p dist

# Build for different platforms based on arguments
BUILD_ALL=false
BUILD_WIN=false
BUILD_MAC=false
BUILD_LINUX=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --all)
            BUILD_ALL=true
            shift
            ;;
        --win|--windows)
            BUILD_WIN=true
            shift
            ;;
        --mac|--macos)
            BUILD_MAC=true
            shift
            ;;
        --linux)
            BUILD_LINUX=true
            shift
            ;;
        --help|-h)
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --all         Build for all platforms"
            echo "  --win         Build for Windows"
            echo "  --mac         Build for macOS"
            echo "  --linux       Build for Linux"
            echo "  --help, -h    Show this help message"
            echo ""
            echo "If no platform is specified, builds for current platform only."
            exit 0
            ;;
        *)
            print_warning "Unknown option: $1"
            shift
            ;;
    esac
done

# If no specific platform is chosen, build for current platform
if [ "$BUILD_ALL" = false ] && [ "$BUILD_WIN" = false ] && [ "$BUILD_MAC" = false ] && [ "$BUILD_LINUX" = false ]; then
    case "$(uname -s)" in
        Darwin*)
            BUILD_MAC=true
            print_status "Detected macOS - building for macOS"
            ;;
        Linux*)
            BUILD_LINUX=true
            print_status "Detected Linux - building for Linux"
            ;;
        CYGWIN*|MINGW32*|MSYS*|MINGW*)
            BUILD_WIN=true
            print_status "Detected Windows - building for Windows"
            ;;
        *)
            print_warning "Unknown platform - building for Linux as default"
            BUILD_LINUX=true
            ;;
    esac
fi

# Build functions
build_windows() {
    print_status "Building for Windows..."
    if npm run build-win; then
        print_success "Windows build completed successfully"
        print_status "Output: dist/Cluely Interview Assistant Setup *.exe"
    else
        print_error "Windows build failed"
        return 1
    fi
}

build_macos() {
    print_status "Building for macOS..."
    if npm run build-mac; then
        print_success "macOS build completed successfully"
        print_status "Output: dist/Cluely Interview Assistant-*.dmg"
    else
        print_error "macOS build failed"
        return 1
    fi
}

build_linux() {
    print_status "Building for Linux..."
    if npm run build-linux; then
        print_success "Linux build completed successfully"
        print_status "Output: dist/Cluely Interview Assistant-*.AppImage"
    else
        print_error "Linux build failed"
        return 1
    fi
}

# Execute builds
BUILD_SUCCESS=true

if [ "$BUILD_ALL" = true ] || [ "$BUILD_WIN" = true ]; then
    if ! build_windows; then
        BUILD_SUCCESS=false
    fi
fi

if [ "$BUILD_ALL" = true ] || [ "$BUILD_MAC" = true ]; then
    if ! build_macos; then
        BUILD_SUCCESS=false
    fi
fi

if [ "$BUILD_ALL" = true ] || [ "$BUILD_LINUX" = true ]; then
    if ! build_linux; then
        BUILD_SUCCESS=false
    fi
fi

# Final status
echo ""
echo "=========================================="
if [ "$BUILD_SUCCESS" = true ]; then
    print_success "🎉 Build process completed successfully!"
    print_status "Built files are available in the 'dist' directory"
    
    # List built files
    if [ -d "dist" ] && [ "$(ls -A dist)" ]; then
        print_status "Built files:"
        ls -la dist/ | grep -E '\.(exe|dmg|AppImage)$' | awk '{print "  - " $9 " (" $5 " bytes)"}'
    fi
    
    echo ""
    print_status "Installation Instructions:"
    echo "  Windows: Run the .exe installer"
    echo "  macOS: Open the .dmg file and drag the app to Applications"
    echo "  Linux: Make the .AppImage executable and run it"
    echo ""
    print_status "Development: Use 'npm start' to run in development mode"
    
else
    print_error "❌ Build process completed with errors"
    print_status "Check the error messages above for details"
    exit 1
fi

echo "=========================================="
