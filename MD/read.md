Voice Input Path
NodeWhat it doesVoice Order WebhookEntry point — receives { userId, message, isVoice, audioBuffer, sessionId, phone }Is Voice Input?Routes to ElevenLabs STT if audio, else uses text directlySpeech to TextElevenLabs /speech-to-text converts audio → textNormalize MessageMerges STT output or raw text into unified message objectLoad Session ContextLoads last 10 messages for conversational memoryDetect LanguageHindi / Marathi / English keyword detection
Intent Classification
NodeWhat it doesIntent Classifier (Groq)LLaMA 70B classifies intent + extracts medicine namesConfidence >= 0.65?Low confidence → asks user to clarifyRoute by Intentorder_medicine / prescription_upload / check_order_status / general_query
Prescription Path
NodeWhat it doesPrescription Image WebhookSeparate endpoint for image uploadOCR Extract TextBuilt-in n8n OCR on the imageOCR Confidence Check< 0.5 → asks to re-uploadPrescription Data ExtractorGroq extracts medicines, dosage, timing, doctor details
Cart → Delivery → Payment
NodeWhat it doesBuild Cart from MedicinesAssembles cart with cartStage state machineGenerate Cart ConfirmationAI reads out medicines, asks "say yes to confirm"Parse Family Member ResponseDetects father/mother/wife/child from voiceAsk Delivery OptionReads out Standard (₹0) / Express (₹50) / Emergency (₹200)Parse Delivery + Calculate TotalSubtotal + 12% GST + delivery = totalParse Payment Method from VoiceDetects UPI / Card / Net Banking / COD from speechCreate Razorpay OrderHits Razorpay API, gets order_idGenerate Order NumberORD-YYYYMMDD-XXXX formatSave Order to MongoDBSaves full order as PENDING_PAYMENTSend WhatsApp Payment LinkSends Razorpay link to user's phone
After Payment
NodeWhat it doesRazorpay Payment WebhookRazorpay POSTs here after user paysVerify SignatureHMAC SHA256 verificationUpdate Order to PAIDMongoDB updateTrigger WarehouseCalls your existing Warehouse Fulfillment AgentSend Confirmation WhatsApp"✅ Payment confirmed, order being packed"
Credentials needed

GROQ_API_KEY — for all LLM nodes
ELEVENLABS_API_KEY — STT + TTS
RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET — for Razorpay order creation
RAZORPAY_WEBHOOK_SECRET — for signature verification
WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID — WhatsApp notifications
MongoDB credentials in n8n credential store