import { Layout } from "@/components/Layout";
import { 
  useGetSummary, 
  getGetSummaryQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { format } from "date-fns";

export default function Reports() {
  const { data: summary, isLoading } = useGetSummary({
    query: { queryKey: getGetSummaryQueryKey() }
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    if (!summary) return;

    const csvContent = [
      ["Metric", "Amount/Value"],
      ["Current Balance", summary.currentBalance],
      ["Total Added", summary.totalAdded],
      ["Total Withdrawn", summary.totalWithdrawal],
      ["Total Profit", summary.totalProfit],
      ["Total Loss", summary.totalLoss],
      ["Growth %", summary.growthPercent],
      ["Generated At", new Date().toISOString()]
    ].map(e => e.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `portfolio_summary_${format(new Date(), 'yyyyMMdd')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground">Export your portfolio statements</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportCSV}>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          <Button onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print / PDF
          </Button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto printable-area">
        <Card className="glass-panel">
          <CardHeader className="text-center pb-8 border-b border-border">
            <CardTitle className="text-2xl">Portfolio Statement</CardTitle>
            <CardDescription>
              Generated on {format(new Date(), 'MMMM d, yyyy')}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-8">
            {isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : summary ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4 text-lg">
                  <div className="text-muted-foreground">Current Balance</div>
                  <div className="font-bold text-right data-value">{formatCurrency(summary.currentBalance)}</div>
                  
                  <div className="text-muted-foreground">Overall Growth</div>
                  <div className={`font-bold text-right data-value ${summary.growthPercent >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {summary.growthPercent > 0 ? '+' : ''}{summary.growthPercent.toFixed(2)}%
                  </div>
                </div>

                <div className="my-8 border-t border-border"></div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-lg mb-4">Capital Flow</h3>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-muted-foreground">Total Added</span>
                    <span className="font-medium data-value text-blue-500">{formatCurrency(summary.totalAdded)}</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-muted-foreground">Total Withdrawn</span>
                    <span className="font-medium data-value text-amber-500">{formatCurrency(summary.totalWithdrawal)}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-t border-border/50">
                    <span className="font-medium">Net Capital Invested</span>
                    <span className="font-medium data-value">{formatCurrency(summary.totalAdded - summary.totalWithdrawal)}</span>
                  </div>
                </div>

                <div className="my-8 border-t border-border"></div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-lg mb-4">Performance</h3>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-muted-foreground">Total Realized Profit</span>
                    <span className="font-medium data-value text-success">{formatCurrency(summary.totalProfit)}</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-muted-foreground">Total Realized Loss</span>
                    <span className="font-medium data-value text-destructive">{formatCurrency(summary.totalLoss)}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-t border-border/50">
                    <span className="font-medium">Net Realized P&L</span>
                    <span className={`font-medium data-value ${summary.totalProfit - summary.totalLoss >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {formatCurrency(summary.totalProfit - summary.totalLoss)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                Could not load statement data.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .printable-area, .printable-area * {
            visibility: visible;
          }
          .printable-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .glass-panel {
            box-shadow: none;
            border: none;
          }
        }
      `}</style>
    </Layout>
  );
}
