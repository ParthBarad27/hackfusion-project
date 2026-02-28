import { MessageCircle, Zap, ArrowRight } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Card } from './Card';

export function OrderMethodModal({ isOpen, onClose, onSelect }) {
  const methods = [
    {
      id: 'chatbot',
      name: 'Chat Bot',
      icon: MessageCircle,
      description: 'Interactive text-based ordering with instant responses',
      features: ['Fast & Simple', 'Text-based', '24/7 Available'],
      color: 'from-blue-500 to-blue-600',
    },
    {
      id: 'ai-avatar',
      name: 'AI Avatar',
      icon: Zap,
      description: 'Immersive voice-enabled experience with AI assistant',
      features: ['Voice Support', '3D Avatar', 'Natural Chat'],
      color: 'from-purple-500 to-purple-600',
    },
  ];

  const handleSelect = (methodId) => {
    onSelect(methodId);
    onClose();
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose}
      size="lg"
      title="Choose Your Ordering Method"
      description="Select how you'd like to place your order"
    >
      <div className="space-y-6 p-6">
        {/* Info Banner */}
        <div className="rounded-lg bg-gradient-to-r from-brand.green/10 to-brand.blue/10 border border-brand.green/30 p-4">
          <p className="text-sm text-gray-700 font-medium">
            Choose the method that works best for you to complete your order
          </p>
        </div>

        {/* Methods Grid */}
        <div className="grid gap-4 md:grid-cols-2">
          {methods.map((method) => {
            const Icon = method.icon;
            return (
              <Card
                key={method.id}
                hoverable
                className="group relative overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl border-2 border-gray-200 hover:border-brand.blue"
                onClick={() => handleSelect(method.id)}
              >
                {/* Gradient Background */}
                <div className={`absolute inset-0 opacity-0 group-hover:opacity-5 bg-gradient-to-br ${method.color} transition-opacity`} />

                <div className="relative z-10 p-6 space-y-4">
                  {/* Icon */}
                  <div className={`inline-flex p-4 rounded-full bg-gradient-to-br ${method.color} text-white shadow-lg group-hover:scale-110 transition-transform`}>
                    <Icon className="h-6 w-6" />
                  </div>

                  {/* Title */}
                  <h3 className="text-xl font-bold text-gray-900 group-hover:text-brand.blue transition-colors">
                    {method.name}
                  </h3>

                  {/* Description */}
                  <p className="text-sm text-gray-600 leading-relaxed">
                    {method.description}
                  </p>

                  {/* Features */}
                  <ul className="space-y-2">
                    {method.features.map((feature, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-xs text-gray-600">
                        <div className="h-1.5 w-1.5 rounded-full bg-brand.green" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  {/* CTA Button */}
                  <Button
                    fullWidth
                    className={`mt-4 bg-gradient-to-r ${method.color} text-white hover:shadow-lg transition-all group-hover:scale-105 gap-2`}
                    onClick={() => handleSelect(method.id)}
                  >
                    <span>Select {method.name}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Footer Note */}
        <div className="border-t border-gray-200 pt-4">
          <p className="text-xs text-gray-500 text-center">
            You can switch between methods anytime during checkout. Both methods are equally secure and reliable.
          </p>
        </div>
      </div>
    </Modal>
  );
}
