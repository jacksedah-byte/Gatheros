import { PageHeader } from "@/components/app/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";
import { dateTime, initials, titleCase } from "@/lib/format";
import { useQuery } from "convex/react";
import { Clock3, Mail, MapPin, Phone, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";

function Card({ person }: { person: Record<string, unknown> }) {
  const name = String(person.name ?? "Team member");
  const photo = person.photoUrl as string | null;
  const cover = person.coverUrl as string | null;
  const skills = (person.skills ?? []) as string[];
  const languages = (person.languages ?? []) as string[];

  return (
    <article className="overflow-hidden rounded-2xl border border-border/80 bg-card panel-shadow">
      <div
        className="h-16 bg-[linear-gradient(135deg,#0B6B4F,#155F8D)]"
        style={
          cover
            ? {
                backgroundImage: `url(${cover})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : undefined
        }
      />
      <div className="px-4 pb-4">
        <div className="-mt-7 flex items-end gap-3">
          {photo ? (
            <img
              src={photo}
              alt={`${name} profile photo`}
              className="size-14 rounded-full border-2 border-card object-cover"
            />
          ) : (
            <span className="flex size-14 items-center justify-center rounded-full border-2 border-card bg-secondary text-sm font-semibold text-foreground">
              {initials(name)}
            </span>
          )}
          <div className="min-w-0 pb-1">
            <p className="truncate text-sm font-semibold">{name}</p>
            {person.preferredName ? (
              <p className="truncate text-[11px] text-muted-foreground">
                Goes by {String(person.preferredName)}
                {person.pronouns ? ` · ${String(person.pronouns)}` : ""}
              </p>
            ) : person.pronouns ? (
              <p className="truncate text-[11px] text-muted-foreground">
                {String(person.pronouns)}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="text-[10.5px]">
            {String(person.roleLabel ?? titleCase(String(person.role ?? "")))}
          </Badge>
          {Boolean(person.departmentName) && (
            <Badge variant="secondary" className="text-[10.5px]">
              {String(person.departmentName)}
            </Badge>
          )}
          {Boolean(person.disabled) && (
            <Badge variant="outline" className="text-[10.5px] text-red-700">
              Closed
            </Badge>
          )}
        </div>

        {Boolean(person.title) && (
          <p className="mt-2 text-[11.5px] text-muted-foreground">
            {String(person.title)}
          </p>
        )}
        {Boolean(person.bio) && (
          <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-5 text-muted-foreground">
            {String(person.bio)}
          </p>
        )}

        <div className="mt-2.5 space-y-1 text-[11.5px] text-muted-foreground">
          {Boolean(person.location) && (
            <p className="flex items-center gap-1.5">
              <MapPin className="size-3" /> {String(person.location)}
            </p>
          )}
          {Boolean(person.workHours) && (
            <p className="flex items-center gap-1.5">
              <Clock3 className="size-3" /> {String(person.workHours)}
              {person.timezone ? ` · ${String(person.timezone)}` : ""}
            </p>
          )}
          {Boolean(person.managerName) && (
            <p className="flex items-center gap-1.5">
              <Users className="size-3" /> Reports to{" "}
              {String(person.managerName)}
            </p>
          )}
          {Boolean(person.startDate) && (
            <p>Joined {dateTime(Number(person.startDate))}</p>
          )}
        </div>

        {skills.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {skills.slice(0, 6).map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-[10px]"
              >
                {skill}
              </span>
            ))}
          </div>
        )}
        {languages.length > 0 && (
          <p className="mt-1.5 text-[10.5px] text-muted-foreground">
            Speaks {languages.join(", ")}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {Boolean(person.email) && (
            <Button asChild size="sm" variant="outline" className="h-7 text-[11px]">
              <a href={`mailto:${String(person.email)}`}>
                <Mail className="size-3" /> Email
              </a>
            </Button>
          )}
          {Boolean(person.phone) && (
            <Button asChild size="sm" variant="ghost" className="h-7 text-[11px]">
              <a href={`tel:${String(person.phone)}`}>
                <Phone className="size-3" /> Call
              </a>
            </Button>
          )}
          {Boolean(person.links) && (
            <Button asChild size="sm" variant="ghost" className="h-7 text-[11px]">
              <a
                href={String(person.links)}
                target="_blank"
                rel="noreferrer noopener"
              >
                Profile link
              </a>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Directory() {
  const people = useQuery(api.profile.directory);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");

  const departments = useMemo(() => {
    const rows = new Set<string>();
    for (const person of people ?? []) {
      if (person.departmentName) rows.add(person.departmentName);
    }
    return [...rows].sort();
  }, [people]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (people ?? []).filter((person) => {
      if (department !== "all" && person.departmentName !== department) {
        return false;
      }
      if (!term) return true;
      return [
        person.name,
        person.preferredName,
        person.title,
        person.roleLabel,
        person.departmentName,
        person.location,
        ...(person.skills ?? []),
        ...(person.languages ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [people, search, department]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Team directory"
        description="Find anyone in the workspace. Photos, roles, skills and contact details come from each person's own profile."
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, role, skill or location"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <select
          value={department}
          onChange={(event) => setDepartment(event.target.value)}
          className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
          aria-label="Filter by department"
        >
          <option value="all">All departments</option>
          {departments.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <span className="text-[11.5px] text-muted-foreground">
          {visible.length} of {(people ?? []).length} people
        </span>
      </div>

      {!people ? (
        <p className="animate-pulse text-xs text-muted-foreground">
          Loading the directory…
        </p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-xs text-muted-foreground">
          No one matches this search.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((person) => (
            <Card key={person._id} person={person as Record<string, unknown>} />
          ))}
        </div>
      )}
    </div>
  );
}
