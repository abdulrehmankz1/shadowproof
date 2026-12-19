"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CopyButton } from "@/components/copy-button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type CodeFile = { id: string; label: string; path: string; code: string };

/** The function's source, its Rattle twin and the regression test, one at a time. */
export function CodeTabs({ files }: { files: CodeFile[] }) {
  const [tab, setTab] = useState(files[0]?.id ?? "");
  const still = useReducedMotion();
  const file = files.find((f) => f.id === tab) ?? files[0];
  if (!file) return null;
  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-0 rounded-md border">
      <div className="flex items-center gap-2 border-b pr-1">
        <TabsList variant="line" className="h-10 min-w-0 flex-1 justify-start overflow-x-auto overflow-y-hidden px-1">
          {files.map((f) => (
            <TabsTrigger key={f.id} value={f.id} className="h-10 flex-none px-3 text-[13px] after:bg-foreground group-data-[orientation=horizontal]/tabs:after:bottom-0">
              {f.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <CopyButton text={file.code} label={`Copy ${file.label.toLowerCase()}`} />
      </div>
      <p className="label border-b bg-card px-4 py-1.5">{file.path}</p>
      <AnimatePresence mode="wait" initial={false}>
        <motion.pre
          key={file.id}
          tabIndex={0}
          className="code max-h-[480px] overflow-auto p-4"
          initial={still ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={still ? undefined : { opacity: 0 }}
          transition={{ duration: 0.12 }}
        >
          {file.code}
        </motion.pre>
      </AnimatePresence>
    </Tabs>
  );
}
