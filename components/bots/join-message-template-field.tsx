"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type JoinMessageTemplate = "standard" | "legacy";

export function joinMessageTemplatePayload(value: JoinMessageTemplate) {
  return { joinMessageTemplate: value };
}

type Props = {
  id?: string;
  value: JoinMessageTemplate;
  onChange: (value: JoinMessageTemplate) => void;
};

export function JoinMessageTemplateField({
  id = "joinMessageTemplate",
  value,
  onChange,
}: Props) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-xs tracking-wider uppercase">
        Join message
      </Label>
      <Select
        value={value}
        onValueChange={(next) => onChange(next as JoinMessageTemplate)}
      >
        <SelectTrigger id={id} className="w-full rounded-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="standard">Standard</SelectItem>
          <SelectItem value="legacy">Legacy</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-[10px] text-muted-foreground">
        Legacy: &quot;A new member, tag, has joined the server: name&quot;
      </p>
    </div>
  );
}
