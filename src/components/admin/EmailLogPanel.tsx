import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const PAGE = 100;
const when = (iso: string) => new Date(iso).toLocaleString();
const tone = (status: string) =>
  status === "sent" || status === "replied" || status === "acknowledged"
    ? "bg-compliant/20 text-compliant"
    : status === "failed" || status === "reply_failed"
      ? "bg-destructive/20 text-destructive"
      : "bg-muted text-muted-foreground";

const EmailLogPanel = () => {
  const sends = useQuery({
    queryKey: ["admin-email-sends"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("email_sends")
        .select("id, recipient, subject, flow, resend_message_id, status, error, attempt, inbound_id, created_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(PAGE);
      if (error) throw error;
      return data;
    },
  });

  const inbound = useQuery({
    queryKey: ["admin-inbound-emails"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("inbound_emails")
        .select("id, from_address, to_address, subject, body, received_at, status, class, reply_message_id, forwarded_to_operator")
        .order("received_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(PAGE);
      if (error) throw error;
      const ids = data.map((r) => r.id);
      const replies = ids.length
        ? await supabase
            .from("email_sends")
            .select("id, inbound_id, recipient, subject, flow, status, resend_message_id, error, created_at")
            .in("inbound_id", ids)
            .order("created_at", { ascending: true })
        : { data: [], error: null };
      if (replies.error) throw replies.error;
      return data.map((r) => ({ ...r, replies: (replies.data ?? []).filter((s) => s.inbound_id === r.id) }));
    },
  });

  const refresh = () => {
    sends.refetch();
    inbound.refetch();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={refresh} disabled={sends.isFetching || inbound.isFetching}>
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Received ({inbound.data?.length ?? 0} latest)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {inbound.isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}
          {inbound.error && <p className="text-xs text-destructive">{(inbound.error as Error).message}</p>}
          {inbound.data?.length === 0 && (
            <p className="text-xs text-muted-foreground">No incoming email has been received yet.</p>
          )}
          {inbound.data?.map((m) => (
            <details key={m.id} className="rounded border border-border p-3">
              <summary className="cursor-pointer text-xs flex flex-wrap items-center gap-2">
                <span className="font-mono">{m.from_address}</span>
                <span className="truncate max-w-[280px]">{m.subject || "(no subject)"}</span>
                <Badge className={`text-[10px] ${tone(m.status)}`}>{m.status}</Badge>
                {m.class && <Badge variant="outline" className="text-[10px]">{m.class}</Badge>}
                {m.forwarded_to_operator && <Badge variant="outline" className="text-[10px]">forwarded</Badge>}
                <span className="text-muted-foreground ml-auto">{when(m.received_at)}</span>
              </summary>
              <pre className="mt-3 whitespace-pre-wrap text-xs text-muted-foreground max-h-64 overflow-auto">{m.body || "(empty message)"}</pre>
              <div className="mt-3 space-y-1">
                {m.replies.length === 0 && <p className="text-xs text-muted-foreground">No email was sent for this message.</p>}
                {m.replies.map((s) => (
                  <p key={s.id} className="text-xs">
                    <Badge className={`text-[10px] mr-2 ${tone(s.status)}`}>{s.status}</Badge>
                    <span className="font-mono">{s.flow}</span> → {s.recipient} · {s.subject}
                    {s.resend_message_id && <span className="text-muted-foreground font-mono"> · {s.resend_message_id}</span>}
                    {s.error && <span className="text-destructive"> · {s.error}</span>}
                  </p>
                ))}
              </div>
            </details>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sent ({sends.data?.length ?? 0} latest)</CardTitle>
        </CardHeader>
        <CardContent>
          {sends.isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}
          {sends.error && <p className="text-xs text-destructive">{(sends.error as Error).message}</p>}
          {sends.data?.length === 0 && <p className="text-xs text-muted-foreground">No email has been logged yet.</p>}
          {!!sends.data?.length && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Flow</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Attempt</TableHead>
                  <TableHead>Resend id / error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sends.data.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="text-xs whitespace-nowrap">{when(s.created_at)}</TableCell>
                    <TableCell className="text-xs font-mono">{s.recipient}</TableCell>
                    <TableCell className="text-xs max-w-[260px] truncate">{s.subject}</TableCell>
                    <TableCell className="text-xs font-mono">{s.flow}</TableCell>
                    <TableCell><Badge className={`text-[10px] ${tone(s.status)}`}>{s.status}</Badge></TableCell>
                    <TableCell className="text-xs">{s.attempt}</TableCell>
                    <TableCell className="text-xs font-mono max-w-[280px] break-all">
                      {s.error ? <span className="text-destructive">{s.error}</span> : s.resend_message_id}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default EmailLogPanel;
