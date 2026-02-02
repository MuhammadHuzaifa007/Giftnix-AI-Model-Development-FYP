import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Shield, 
  Zap, 
  BarChart3, 
  Lock, 
  Clock, 
  CheckCircle, 
  Brain, 
  Globe 
} from "lucide-react";

interface Feature {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  benefits: string[];
  badge?: string;
}

interface FeatureShowcaseProps {
  variant?: "features" | "use-cases";
}

export default function FeatureShowcase({ variant = "features" }: FeatureShowcaseProps) {
  const features: Feature[] = [
    {
      title: "Real-Time Detection",
      description: "Instant fraud analysis powered by advanced machine learning algorithms",
      icon: Zap,
      badge: "AI",
      benefits: [
        "Millisecond response time",
        "24/7 monitoring",
        "Instant alerts"
      ]
    },
    {
      title: "Secure Transactions",
      description: "Bank-grade security with end-to-end encryption for all transactions",
      icon: Lock,
      benefits: [
        "256-bit encryption",
        "PCI DSS compliant",
        "Zero data breaches"
      ]
    },
    {
      title: "AI-Powered Accuracy",
      description: "99.8% accuracy rate with continuous learning and model improvement",
      icon: Brain,
      badge: "ML",
      benefits: [
        "Advanced neural networks",
        "Continuous learning",
        "Pattern recognition"
      ]
    },
    {
      title: "Data Insights",
      description: "Comprehensive analytics and reporting for transaction patterns",
      icon: BarChart3,
      benefits: [
        "Real-time dashboards",
        "Custom reports",
        "Trend analysis"
      ]
    }
  ];

  const useCases: Feature[] = [
    {
      title: "Banking",
      description: "Protect customer accounts from unauthorized transactions and identity theft",
      icon: Shield,
      benefits: [
        "Account protection",
        "Transaction monitoring",
        "Risk assessment"
      ]
    },
    {
      title: "E-commerce",
      description: "Secure online shopping experiences with real-time fraud prevention",
      icon: Globe,
      benefits: [
        "Checkout protection",
        "Seller verification",
        "Chargeback prevention"
      ]
    },
    {
      title: "Digital Wallets",
      description: "Enhanced security for mobile payments and digital currency transactions",
      icon: Lock,
      benefits: [
        "Mobile security",
        "Biometric verification",
        "Transaction limits"
      ]
    },
    {
      title: "Payment Processors",
      description: "Comprehensive fraud detection for high-volume payment processing",
      icon: Clock,
      benefits: [
        "High throughput",
        "Scalable solutions",
        "Regulatory compliance"
      ]
    }
  ];

  const items = variant === "features" ? features : useCases;
  const title = variant === "features" ? "Platform Features" : "Use Cases";
  const subtitle = variant === "features" 
    ? "Advanced capabilities that make fraud detection seamless and effective"
    : "Industries and applications where our fraud detection system excels";

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold mb-2">{title}</h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          {subtitle}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {items.map((item, index) => (
          <FeatureCard key={index} feature={item} />
        ))}
      </div>
    </div>
  );
}

interface FeatureCardProps {
  feature: Feature;
}

function FeatureCard({ feature }: FeatureCardProps) {
  const Icon = feature.icon;

  return (
    <Card className="hover-elevate group h-full">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between mb-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Icon className="h-6 w-6 text-primary" />
          </div>
          {feature.badge && (
            <Badge variant="secondary" className="text-xs">
              {feature.badge}
            </Badge>
          )}
        </div>
        
        <CardTitle className="text-lg" data-testid={`feature-title-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}>
          {feature.title}
        </CardTitle>
        
        <CardDescription data-testid={`feature-description-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}>
          {feature.description}
        </CardDescription>
      </CardHeader>
      
      <CardContent>
        <div className="space-y-2">
          {feature.benefits.map((benefit, index) => (
            <div 
              key={index} 
              className="flex items-center gap-2 text-sm"
              data-testid={`feature-benefit-${feature.title.toLowerCase().replace(/\s+/g, '-')}-${index}`}
            >
              <CheckCircle className="h-3 w-3 text-chart-2 flex-shrink-0" />
              <span className="text-muted-foreground">{benefit}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}