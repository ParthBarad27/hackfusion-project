#!/usr/bin/env python
"""
Avatar Voice Input Demo - Control your avatar with voice or text
Make sure avatar backend is running on localhost:3000
"""

from voice.microphone_listener import MicrophoneListener
import sys

def demo_voice_input():
    """Demo: Convert voice to text and send to avatar"""
    print("\n" + "="*60)
    print("🎤 VOICE INPUT MODE")
    print("="*60)
    print("Your microphone will activate. Speak clearly and naturally.")
    print("Press Ctrl+C to stop.\n")
    
    listener = MicrophoneListener()
    listener.continuous_listen()

def demo_text_input():
    """Demo: Send text messages to avatar"""
    print("\n" + "="*60)
    print("⌨️ TEXT INPUT MODE")
    print("="*60)
    print("Type messages to send to the avatar.")
    print("Type 'quit' or 'exit' to stop.\n")
    
    listener = MicrophoneListener()
    
    while True:
        try:
            message = input("You: ").strip()
            if message.lower() in ['quit', 'exit', 'q']:
                print("👋 Goodbye!")
                break
            if message:
                response = listener.send_to_avatar(message)
                print()
        except KeyboardInterrupt:
            print("\n👋 Goodbye!")
            break

def main():
    print("\n" + "="*70)
    print("🤖 AVATAR VOICE & TEXT INPUT SYSTEM")
    print("="*70)
    print("\nChoose input mode:")
    print("  1. Voice Input  (🎤 Speak to avatar)")
    print("  2. Text Input   (⌨️ Type to avatar)")
    print("  3. Exit         (Quit)")
    print("\nMake sure avatar backend is running: http://localhost:3000\n")
    
    choice = input("Enter choice (1/2/3): ").strip()
    
    if choice == '1':
        demo_voice_input()
    elif choice == '2':
        demo_text_input()
    elif choice == '3':
        print("👋 Goodbye!")
        sys.exit(0)
    else:
        print("❌ Invalid choice. Please enter 1, 2, or 3.")
        main()

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n👋 Stopped.")
        sys.exit(0)
