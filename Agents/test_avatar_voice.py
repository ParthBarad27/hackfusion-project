#!/usr/bin/env python
"""Test voice-to-avatar flow with Groq"""

from voice.microphone_listener import MicrophoneListener
import json

listener = MicrophoneListener()
print('🎙️ Testing voice system with avatar backend...')
print(f'Backend URL: {listener.avatar_url}')
print()

# Test sending a message to avatar
test_message = 'I am feeling anxious and stressed about my health'
print(f'📤 Sending test message: "{test_message}"')
response = listener.send_to_avatar(test_message)

if response and 'messages' in response:
    print(f'\n✅ Avatar responded with {len(response["messages"])} message(s)\n')
    for i, msg in enumerate(response['messages']):
        print(f'📝 Message {i+1}:')
        print(f'   Text: {msg.get("text", "[No text]")[:100]}')
        print(f'   Emotion: {msg.get("facialExpression", "unknown")}')
        print(f'   Animation: {msg.get("animation", "unknown")}')
        print(f'   Audio Generated: {"✅ Yes" if msg.get("audio") else "❌ No"}')
        print()
else:
    print('❌ No response from avatar')
    print('Response:', response)
