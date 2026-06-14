import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  useCreateTransaction, 
  useUpdateTransaction,
  getListTransactionsQueryKey
} from "@workspace/api-client-react";
import { Transaction, TransactionInputType, TransactionUpdateType } from "@workspace/api-client-react/src/generated/api.schemas";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface TransactionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transactionToEdit?: Transaction;
}

export function TransactionModal({ open, onOpenChange, transactionToEdit }: TransactionModalProps) {
  const isEditing = !!transactionToEdit;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();

  const [type, setType] = useState<string>("add_money");
  const [amount, setAmount] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [date, setDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));

  // Reset form when modal opens/closes or when transactionToEdit changes
  useEffect(() => {
    if (open) {
      if (transactionToEdit) {
        setType(transactionToEdit.type);
        setAmount(transactionToEdit.amount.toString());
        setNote(transactionToEdit.note || "");
        setDate(format(new Date(transactionToEdit.transactionDate), 'yyyy-MM-dd'));
      } else {
        setType("add_money");
        setAmount("");
        setNote("");
        setDate(format(new Date(), 'yyyy-MM-dd'));
      }
    }
  }, [open, transactionToEdit]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      toast({ title: "Please enter a valid amount", variant: "destructive" });
      return;
    }

    if (isEditing && transactionToEdit) {
      updateMutation.mutate({
        transactionId: transactionToEdit.id,
        data: {
          type: type as TransactionUpdateType,
          amount: Number(amount),
          note,
          transactionDate: new Date(date).toISOString()
        }
      }, {
        onSuccess: () => {
          toast({ title: "Transaction updated" });
          queryClient.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
          queryClient.invalidateQueries({ queryKey: ["/api/portfolio/summary"] as any });
          queryClient.invalidateQueries({ queryKey: ["/api/portfolio/activity"] as any });
          onOpenChange(false);
        },
        onError: (err: any) => {
          toast({ title: "Failed to update", description: err.message, variant: "destructive" });
        }
      });
    } else {
      createMutation.mutate({
        data: {
          type: type as TransactionInputType,
          amount: Number(amount),
          note,
          transactionDate: new Date(date).toISOString()
        }
      }, {
        onSuccess: () => {
          toast({ title: "Transaction added" });
          queryClient.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
          queryClient.invalidateQueries({ queryKey: ["/api/portfolio/summary"] as any });
          queryClient.invalidateQueries({ queryKey: ["/api/portfolio/activity"] as any });
          onOpenChange(false);
        },
        onError: (err: any) => {
          toast({ title: "Failed to create", description: err.message, variant: "destructive" });
        }
      });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Transaction" : "Add Transaction"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="type">Transaction Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="add_money">Add Money</SelectItem>
                <SelectItem value="withdrawal">Withdrawal</SelectItem>
                <SelectItem value="profit">Profit</SelectItem>
                <SelectItem value="loss">Loss</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="amount">Amount ($)</Label>
            <Input 
              id="amount" 
              type="number" 
              step="0.01" 
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input 
              id="date" 
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">Note (Optional)</Label>
            <Textarea 
              id="note" 
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="E.g., AAPL stock dividend"
              className="resize-none"
              rows={3}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isEditing ? "Update" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
