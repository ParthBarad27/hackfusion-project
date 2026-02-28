"""
Microphone listener using SpeechRecognition to capture voice input
and send it to the avatar backend via HTTP
"""
import speech_recognition as sr
import requests
import json
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()

class MicrophoneListener:
    def __init__(self, avatar_backend_url="http://localhost:3000/chat"):
        """
        Initialize the microphone listener
        
        Args:
            avatar_backend_url: URL of the avatar backend chat endpoint
        """
        self.recognizer = sr.Recognizer()
        self.microphone = sr.Microphone()
        self.avatar_url = avatar_backend_url
        
        # Adjust microphone sensitivity
        with self.microphone as source:
            self.recognizer.adjust_for_ambient_noise(source, duration=1)
    
    def listen_once(self):
        """
        Listen for one voice input and return the transcribed text
        
        Returns:
            str: Transcribed text, or None if recognition failed
        """
        try:
            with self.microphone as source:
                print("🎤 Listening... (speak now)")
                audio = self.recognizer.listen(source, timeout=10)
            
            print("⏳ Transcribing...")
            # Using Google Speech Recognition (free, doesn't require API key)
            text = self.recognizer.recognize_google(audio)
            print(f"✅ You said: {text}")
            return text
        
        except sr.UnknownValueError:
            print("❌ Could not understand what you said. Please try again.")
            return None
        except sr.RequestError as e:
            print(f"❌ Speech recognition service error: {e}")
            return None
        except sr.Timeout:
            print("❌ No speech detected. Please try again.")
            return None
    
    def listen_and_send(self):
        """
        Listen for voice input and send it to the avatar backend
        
        Returns:
            dict: Response from avatar backend
        """
        text = self.listen_once()
        if text:
            return self.send_to_avatar(text)
        return None
    
    def send_to_avatar(self, message):
        """
        Send a message to the avatar backend
        
        Args:
            message: Text message to send
            
        Returns:
            dict: Response from avatar backend
        """
        try:
            payload = {"message": message}
            print(f"📤 Sending to avatar: {message}")
            
            response = requests.post(
                self.avatar_url,
                json=payload,
                timeout=30
            )
            response.raise_for_status()
            
            result = response.json()
            print(f"✅ Avatar response: {result}")
            return result
        
        except requests.exceptions.RequestException as e:
            print(f"❌ Error sending to avatar: {e}")
            return None
    
    def continuous_listen(self):
        """
        Continuously listen for voice input and send to avatar
        Press Ctrl+C to stop
        """
        print("🚀 Starting continuous voice input...")
        print("Press Ctrl+C to stop\n")
        
        try:
            while True:
                self.listen_and_send()
                print("\n" + "="*50 + "\n")
        
        except KeyboardInterrupt:
            print("\n\n👋 Stopped listening.")


if __name__ == "__main__":
    # Simple usage example
    listener = MicrophoneListener()
    listener.continuous_listen()
