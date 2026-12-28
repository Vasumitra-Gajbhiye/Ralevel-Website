"use client";

import { Busy } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage, flashcardsApi } from "@/lib/flashcards/client";
import { FLASHCARD_BOARDS, FLASHCARD_LEVELS } from "@/lib/validation/flashcards";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, Select, SubjectSelect } from "../_components/fields";

const EMPTY = { subject: "", board: "", level: "", code: "", cardsPerPoint: 2 };

export default function AddPlanDialog({ subjects }: { subjects: { slug: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<typeof EMPTY>) => setPlan((old) => ({ ...old, ...change }));

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await flashcardsApi.addPlan(plan);
      setOpen(false);
      setPlan(EMPTY);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-blue-600 text-white hover:bg-blue-700">
          <Plus /> Add plan
        </Button>
      </DialogTrigger>
      <DialogContent className="tracking-normal sm:max-w-md">
        <form onSubmit={add} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Add plan</DialogTitle>
            <DialogDescription>Duet writes one deck for each topic in the syllabus.</DialogDescription>
          </DialogHeader>
          <Field label="Subject">
            <SubjectSelect
              subjects={subjects}
              value={plan.subject}
              onChange={(subject) => set({ subject })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Board">
              <Select value={plan.board} onChange={(e) => set({ board: e.target.value })}>
                <option value="" disabled>
                  Choose
                </option>
                {FLASHCARD_BOARDS.map((board) => (
                  <option key={board}>{board}</option>
                ))}
              </Select>
            </Field>
            <Field label="Level">
              <Select value={plan.level} onChange={(e) => set({ level: e.target.value })}>
                <option value="" disabled>
                  Choose
                </option>
                {FLASHCARD_LEVELS.map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </Select>
            </Field>
            <Field label="Syllabus code">
              <Input
                value={plan.code}
                onChange={(e) => set({ code: e.target.value })}
                maxLength={20}
                placeholder="9702"
                className="bg-white"
              />
            </Field>
            <Field label="Cards per point">
              <Select
                value={plan.cardsPerPoint}
                onChange={(e) => set({ cardsPerPoint: Number(e.target.value) })}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button
              type="submit"
              disabled={busy || !plan.subject || !plan.board || !plan.level || !plan.code.trim()}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {busy ? <Busy>Adding…</Busy> : "Add plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
