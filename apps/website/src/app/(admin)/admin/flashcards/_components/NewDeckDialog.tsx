"use client";

import { Busy } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage, flashcardsApi } from "@/lib/flashcards/client";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, SubjectSelect } from "./fields";

export default function NewDeckDialog({
  subjects,
}: {
  subjects: { slug: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await flashcardsApi.create({ subject, title: title.trim() });
      router.push(`/admin/flashcards/${id}`);
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-blue-600 text-white hover:bg-blue-700">
          <Plus /> New deck
        </Button>
      </DialogTrigger>
      <DialogContent className="tracking-normal sm:max-w-md">
        <form onSubmit={create} className="space-y-4">
          <DialogHeader>
            <DialogTitle>New deck</DialogTitle>
          </DialogHeader>
          <Field label="Subject">
            <SubjectSelect subjects={subjects} value={subject} onChange={setSubject} />
          </Field>
          <Field label="Title">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Waves: key definitions"
              className="bg-white"
            />
          </Field>
          <DialogFooter>
            <Button
              type="submit"
              disabled={busy || !subject || !title.trim()}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {busy ? <Busy>Creating…</Busy> : "Create deck"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
