import { useState, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/contexts/AuthContext";
import { 
  useUpdateProfile,
  useGetSummary,
  getGetSummaryQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { User as UserIcon, Phone, Calendar, Loader2 } from "lucide-react";

export default function Profile() {
  const { user, refetch } = useAuth();
  const { toast } = useToast();
  
  const { data: summary, isLoading: isLoadingSummary } = useGetSummary({
    query: { queryKey: getGetSummaryQueryKey() }
  });

  const updateProfileMutation = useUpdateProfile();

  const [isEditing, setIsEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [age, setAge] = useState("");

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || "");
      setAge(user.age?.toString() || "");
    }
  }, [user]);

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    
    updateProfileMutation.mutate({
      data: {
        firstName: firstName || undefined,
        age: age ? parseInt(age) : undefined
      }
    }, {
      onSuccess: () => {
        toast({ title: "Profile updated successfully" });
        setIsEditing(false);
        refetch();
      },
      onError: (err: any) => {
        toast({ title: "Failed to update profile", description: err.message, variant: "destructive" });
      }
    });
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  if (!user) return null;

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
          <p className="text-muted-foreground">Manage your account settings</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-8">
          <Card className="glass-panel">
            <CardHeader className="text-center">
              <div className="mx-auto w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                <UserIcon className="h-12 w-12 text-primary" />
              </div>
              <CardTitle className="text-2xl">{user.firstName || "User"}</CardTitle>
              <CardDescription>Member since {format(new Date(user.createdAt), 'MMM yyyy')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center gap-3 text-muted-foreground">
                  <Phone className="h-4 w-4" />
                  <span>{user.mobile}</span>
                </div>
                <div className="flex items-center gap-3 text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>{user.age ? `${user.age} years old` : "Age not set"}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-panel">
            <CardHeader>
              <CardTitle className="text-lg">Quick Stats</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingSummary ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ) : summary ? (
                <div className="space-y-4">
                  <div>
                    <div className="text-sm text-muted-foreground">Current Balance</div>
                    <div className="text-xl font-bold data-value">{formatCurrency(summary.currentBalance)}</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Overall P&L</div>
                    <div className={`text-xl font-bold data-value ${summary.totalProfit - summary.totalLoss >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {summary.totalProfit - summary.totalLoss >= 0 ? '+' : ''}
                      {formatCurrency(summary.totalProfit - summary.totalLoss)}
                    </div>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card className="glass-panel">
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>Update your personal details</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdateProfile} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input 
                      id="firstName" 
                      value={firstName} 
                      onChange={(e) => setFirstName(e.target.value)}
                      disabled={!isEditing}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="age">Age</Label>
                    <Input 
                      id="age" 
                      type="number"
                      value={age} 
                      onChange={(e) => setAge(e.target.value)}
                      disabled={!isEditing}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="mobile">Mobile Number (Cannot be changed)</Label>
                    <Input 
                      id="mobile" 
                      value={user.mobile} 
                      disabled
                      className="bg-muted"
                    />
                  </div>
                </div>
                
                <div className="flex justify-end gap-2">
                  {isEditing ? (
                    <>
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={() => {
                          setIsEditing(false);
                          setFirstName(user.firstName || "");
                          setAge(user.age?.toString() || "");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={updateProfileMutation.isPending}>
                        {updateProfileMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Save Changes
                      </Button>
                    </>
                  ) : (
                    <Button type="button" onClick={() => setIsEditing(true)}>
                      Edit Profile
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
