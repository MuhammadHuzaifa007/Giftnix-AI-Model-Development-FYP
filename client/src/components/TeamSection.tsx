import React from "react";
import { Mail, Linkedin, Github } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

/**
 * TeamSection
 * - Shows two cards: you (Syed Muhammad Aoun Shah) and your FYP partner (placeholder).
 * - Update the `members` array to add real partner details and contact links.
 *
 * NOTE: This uses the uploaded image available at:
 * /mnt/data/28ef5ce8-4a44-4553-ae52-181c617dde66.png
 */

type Member = {
  id: string;
  name: string;
  role: string;
  bio: string;
  tags: string[];
  email?: string;
  linkedin?: string;
  github?: string;
  initials?: string;
  misc?: string;
};

const members: Member[] = [
  {
    id: "aoun",
    name: "Syed Muhammad Aoun Shah",
    role: "AI Engineer",
    bio: "BS Artificial Intelligence — Bahria University. Working on Giftnix AI: e-gift card platform with real-time fraud detection and ML-based profiling.",
    tags: ["Deep Learning", "Computer Vision", "Python","C++","react","Node.js", "Talwind CSS"],
    email: "aounnaqvi7272@gmail.com",
    linkedin: " https://www.linkedin.com/in/aoun-shah-64806b2b1 ", // replace
    initials: "AS",
    misc: "Enrollment: 01-136221-028",
  },
  {
    id: "huzaifa",
    name: "Muhammad Huzaifa Zeb",
    role: "Backend & ML & Dev Ops",
    bio: "BS Artificial Intelligence — Bahria University. Working on Giftnix AI: e-gift card platform with real-time fraud detection and ML-based profiling.",
    tags: ["Node.js", "Python", "Docker", "Deployment"],
    email: "huzaifazaib69@gmail.com",
    linkedin: "https://www.linkedin.com/in/muhammad-huzaifa-zeb-2a1783308",
    
    initials: "HZ",
    misc: "Enrollment: 01-136221-042",
  },
];

export default function TeamSection() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {members.map((m) => (
          <div key={m.id} className="bg-white rounded-lg p-6 shadow">
            <div className="flex flex-col items-center text-center">
              <Avatar className="h-16 w-16 mb-3">
                <AvatarFallback>{m.initials ?? m.name.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>

              <h3 className="text-lg font-semibold">{m.name}</h3>
              <div className="text-xs text-primary mb-2">{m.role}</div>
              <p className="text-sm text-muted-foreground max-w-xl">{m.bio}</p>

              {m.misc && <div className="mt-2 text-xs text-muted-foreground">{m.misc}</div>}

              <div className="mt-4 flex gap-2 flex-wrap justify-center">
                {m.tags.map((t) => (
                  <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
                ))}
              </div>

              <div className="mt-4 flex items-center gap-4">
                {m.email && (
                  <a href={`mailto:${m.email}`} className="text-muted-foreground hover:text-foreground flex items-center gap-1">
                    <Mail className="h-4 w-4" /> <span className="text-xs">Email</span>
                  </a>
                )}
                {m.linkedin && (
                  <a href={m.linkedin} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground flex items-center gap-1">
                    <Linkedin className="h-4 w-4" /> <span className="text-xs">LinkedIn</span>
                  </a>
                )}
                {m.github && (
                  <a href={m.github} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground flex items-center gap-1">
                    <Github className="h-4 w-4" /> <span className="text-xs">GitHub</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}
