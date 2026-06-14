import { useEffect, useState, useRef } from "react";
import { useLocation, Link } from "wouter";
import { useSendOtp, useVerifyOtp, getGetMeQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InfoIcon, Loader2, UserPlus, KeyRound, RotateCcw, CheckCircle2, AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

function isValidMobile(mobile: string): boolean {
  const cleaned = mobile.replace(/\D/g, "");
  return cleaned.length >= 10 && cleaned.length <= 15;
}

const OTP_TTL = 10 * 60;
const RESEND_COOLDOWN = 30;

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
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [otpError, setOtpError] = useState("");

  const [secondsLeft, setSecondsLeft] = useState(OTP_TTL);
  const [resendCooldown, setResendCooldown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const resendRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sendOtp = useSendOtp();
  const verifyOtp = useVerifyOtp();

  useEffect(() => {
    if (!isLoading && user) setLocation("/dashboard");
  }, [user, isLoading, setLocation]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (resendRef.current) clearInterval(resendRef.current);
    };
  }, []);

  function startOtpTimers() {
    setSecondsLeft(OTP_TTL);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) { clearInterval(timerRef.current!); return 0; }
        return s - 1;
      });
    }, 1000);

    setResendCooldown(RESEND_COOLDOWN);
    if (resendRef.current) clearInterval(resendRef.current);
    resendRef.current = setInterval(() => {
      setResendCooldown((s) => {
        if (s <= 1) { clearInterval(resendRef.current!); return 0; }
        return s - 1;
      });
    }, 1000);
  }

  function formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!mobile || !isValidMobile(mobile)) {
      errors.mobile = "Enter a valid mobile number (10–15 digits)";
    }
    if (age && (Number(age) < 1 || Number(age) > 120)) {
      errors.age = "Enter a valid age (1–120)";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    sendOtp.mutate({
      data: {
        mobile: mobile.replace(/\D/g, ""),
        isSignup: true,
        firstName: firstName.trim() || undefined,
        age: age ? parseInt(age) : undefined,
      },
    }, {
      onSuccess: (data) => {
        setStep("otp");
        setOtp("");
        setOtpError("");
        if (data.otp) setDevOtp(data.otp);
        startOtpTimers();
        toast({ title: "OTP sent!", description: "Check the blue banner for your code." });
      },
      onError: (err: any) => {
        const msg: string = err?.data?.error ?? err?.message ?? "Failed to send OTP";
        setFieldErrors({ mobile: msg });
      },
    });
  };

  const handleResendOtp = () => {
    if (resendCooldown > 0) return;
    sendOtp.mutate({
      data: {
        mobile: mobile.replace(/\D/g, ""),
        isSignup: true,
        firstName: firstName.trim() || undefined,
        age: age ? parseInt(age) : undefined,
      },
    }, {
      onSuccess: (data) => {
        setOtp("");
        setOtpError("");
        if (data.otp) setDevOtp(data.otp);
        startOtpTimers();
        toast({ title: "OTP resent!", description: "A new code has been generated." });
      },
      onError: (err: any) => {
        toast({ title: "Resend failed", description: err?.data?.error ?? err?.message, variant: "destructive" });
      },
    });
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError("");
    if (!otp || otp.length < 6) {
      setOtpError("Enter the 6-digit code");
      return;
    }
    if (secondsLeft === 0) {
      setOtpError("OTP has expired. Please request a new one.");
      return;
    }

    verifyOtp.mutate({
      data: {
        mobile: mobile.replace(/\D/g, ""),
        otp,
        firstName: firstName.trim() || undefined,
        age: age ? parseInt(age) : undefined,
      },
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        setLocation("/dashboard");
      },
      onError: (err: any) => {
        const msg: string = err?.data?.error ?? err?.message ?? "Invalid OTP";
        setOtpError(msg);
      },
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

        {devOtp && step === "otp" && (
          <Alert className="bg-blue-50 border-blue-300 dark:bg-blue-950 dark:border-blue-700">
            <InfoIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <AlertTitle className="text-blue-800 dark:text-blue-200">Dev mode — your OTP</AlertTitle>
            <AlertDescription className="text-blue-700 dark:text-blue-300">
              Copy this code into the field below:{" "}
              <strong className="text-xl tracking-[0.3em] font-mono">{devOtp}</strong>
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {step === "details" ? (
                <><UserPlus className="h-5 w-5" /> Create account</>
              ) : (
                <><KeyRound className="h-5 w-5" /> Verify your number</>
              )}
            </CardTitle>
            <CardDescription>
              {step === "details"
                ? "Fill in your details to get started"
                : `Enter the 6-digit code sent to ${mobile}`}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {step === "details" ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">Name <span className="text-muted-foreground text-xs">(optional)</span></Label>
                  <Input
                    id="firstName"
                    placeholder="Your first name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="age">Age <span className="text-muted-foreground text-xs">(optional)</span></Label>
                  <Input
                    id="age"
                    type="number"
                    placeholder="e.g. 28"
                    value={age}
                    min={1}
                    max={120}
                    onChange={(e) => { setAge(e.target.value); setFieldErrors((p) => ({ ...p, age: "" })); }}
                    className={fieldErrors.age ? "border-destructive" : ""}
                  />
                  {fieldErrors.age && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" /> {fieldErrors.age}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="mobile">Mobile Number *</Label>
                  <Input
                    id="mobile"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={mobile}
                    onChange={(e) => { setMobile(e.target.value); setFieldErrors((p) => ({ ...p, mobile: "" })); }}
                    required
                    className={fieldErrors.mobile ? "border-destructive" : ""}
                  />
                  {fieldErrors.mobile && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" /> {fieldErrors.mobile}
                    </p>
                  )}
                </div>
                <Button type="submit" className="w-full" disabled={sendOtp.isPending}>
                  {sendOtp.isPending ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending OTP…</>
                  ) : (
                    "Send OTP"
                  )}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="otp">6-digit OTP</Label>
                    <span className={`text-xs font-mono ${secondsLeft <= 60 ? "text-destructive" : "text-muted-foreground"}`}>
                      {secondsLeft > 0 ? `Expires in ${formatTime(secondsLeft)}` : "⚠ Expired"}
                    </span>
                  </div>
                  <Input
                    id="otp"
                    placeholder="• • • • • •"
                    value={otp}
                    onChange={(e) => { setOtp(e.target.value.replace(/\D/g, "").slice(0, 6)); setOtpError(""); }}
                    maxLength={6}
                    inputMode="numeric"
                    autoFocus
                    className={`tracking-[0.5em] text-center text-xl font-mono ${otpError ? "border-destructive" : ""}`}
                  />
                  {otpError && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" /> {otpError}
                    </p>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={verifyOtp.isPending || secondsLeft === 0}>
                  {verifyOtp.isPending ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating account…</>
                  ) : (
                    <><CheckCircle2 className="mr-2 h-4 w-4" /> Verify & Create Account</>
                  )}
                </Button>

                <div className="flex items-center justify-between pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setStep("details")}
                  >
                    ← Edit details
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResendOtp}
                    disabled={resendCooldown > 0 || sendOtp.isPending}
                    className="flex items-center gap-1"
                  >
                    {sendOtp.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>

          <CardFooter className="justify-center border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login">
                <span className="text-primary hover:underline cursor-pointer font-medium">Log in</span>
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
