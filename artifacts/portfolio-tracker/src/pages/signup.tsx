import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useSendOtp, useVerifyOtp, getGetMeQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InfoIcon, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function Signup() {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [mobile, setMobile] = useState("");
  const [firstName, setFirstName] = useState("");
  const [age, setAge] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"details" | "otp">("details");
  const [devOtp, setDevOtp] = useState<string | null>(null);

  const sendOtp = useSendOtp();
  const verifyOtp = useVerifyOtp();

  useEffect(() => {
    if (!isLoading && user) {
      setLocation("/dashboard");
    }
  }, [user, isLoading, setLocation]);

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mobile || mobile.length < 10) {
      toast({ title: "Invalid mobile number", variant: "destructive" });
      return;
    }
    
    sendOtp.mutate({ 
      data: { 
        mobile, 
        isSignup: true,
        firstName: firstName || undefined,
        age: age ? parseInt(age) : undefined
      } 
    }, {
      onSuccess: (data) => {
        setStep("otp");
        if (data.otp) {
          setDevOtp(data.otp);
        }
      },
      onError: (err: any) => {
        toast({ title: "Failed to send OTP", description: err.message, variant: "destructive" });
      }
    });
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length < 6) return;

    verifyOtp.mutate({ 
      data: { 
        mobile, 
        otp,
        firstName: firstName || undefined,
        age: age ? parseInt(age) : undefined
      } 
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        setLocation("/dashboard");
      },
      onError: (err: any) => {
        toast({ title: "Invalid OTP", description: err.message, variant: "destructive" });
      }
    });
  };

  if (isLoading || user) return null;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-primary">Portfolio Pro</h1>
          <p className="text-muted-foreground mt-2">Create your investment account</p>
        </div>

        {devOtp && (
          <Alert className="bg-blue-50 text-blue-900 border-blue-200 dark:bg-blue-950 dark:text-blue-100 dark:border-blue-800">
            <InfoIcon className="h-4 w-4" />
            <AlertTitle>Dev mode active</AlertTitle>
            <AlertDescription>Your OTP is: <strong className="text-lg tracking-widest">{devOtp}</strong></AlertDescription>
          </Alert>
        )}

        <Card className="glass-panel">
          <CardHeader>
            <CardTitle>Sign Up</CardTitle>
            <CardDescription>Join to start tracking your portfolio</CardDescription>
          </CardHeader>
          <CardContent>
            {step === "details" ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input 
                    id="firstName" 
                    placeholder="Enter your name" 
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="age">Age</Label>
                  <Input 
                    id="age" 
                    type="number"
                    placeholder="Enter your age" 
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="mobile">Mobile Number *</Label>
                  <Input 
                    id="mobile" 
                    placeholder="Enter your mobile number" 
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={sendOtp.isPending}>
                  {sendOtp.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Send OTP
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="otp">Enter OTP</Label>
                  <Input 
                    id="otp" 
                    placeholder="6-digit code" 
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    maxLength={6}
                    autoFocus
                    className="tracking-widest text-center text-lg font-mono"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={verifyOtp.isPending}>
                  {verifyOtp.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Verify & Create Account
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("details")}>
                  Back
                </Button>
              </form>
            )}
          </CardContent>
          <CardFooter className="justify-center border-t border-border pt-4">
            <div className="text-sm text-muted-foreground">
              Already have an account? <Link href="/login"><span className="text-primary hover:underline cursor-pointer font-medium">Log in</span></Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
