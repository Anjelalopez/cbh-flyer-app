import { NextResponse } from "next/server";
import { queryAll } from "@/lib/db";
import { FLOATING_HOLIDAYS, occurrencesOfFloatingHoliday, occurrencesOfMonthDay } from "@/lib/calendar";

interface AgentRow {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  birthday: string | null; // YYYY-MM-DD (or full ISO timestamp from Postgres)
  hire_date: string | null;
}
interface CompanyEventRow {
  id: number;
  name: string;
  month: number;
  day: number;
  active: boolean;
}

export interface CalendarEntry {
  date: string;
  kind: "birthday" | "anniversary" | "holiday";
  title: string;
  subjectType: "agent" | "company" | null;
  subjectId: number | null;
  agentName?: string;
  agentPhone?: string | null;
  agentEmail?: string | null;
  years?: number; // for anniversaries: how many years
}

function monthDayFromStored(value: string): { month: number; day: number } {
  // Postgres DATE columns round-trip as "YYYY-MM-DD" or a full ISO timestamp.
  const [, m, d] = value.slice(0, 10).split("-").map(Number) as unknown as [number, number, number];
  return { month: m, day: d };
}

export async function GET() {
  const from = new Date();
  const days = 365;

  const agents = await queryAll<AgentRow>(
    "SELECT id, name, phone, email, birthday, hire_date FROM agents WHERE birthday IS NOT NULL OR hire_date IS NOT NULL"
  );
  const companyEvents = await queryAll<CompanyEventRow>(
    "SELECT * FROM company_events WHERE active = TRUE"
  );

  const entries: CalendarEntry[] = [];

  for (const agent of agents) {
    if (agent.birthday) {
      const { month, day } = monthDayFromStored(agent.birthday);
      for (const date of occurrencesOfMonthDay(month, day, from, days)) {
        entries.push({
          date,
          kind: "birthday",
          title: `${agent.name}'s Birthday`,
          subjectType: "agent",
          subjectId: agent.id,
          agentName: agent.name,
          agentPhone: agent.phone,
          agentEmail: agent.email,
        });
      }
    }
    if (agent.hire_date) {
      const { month, day } = monthDayFromStored(agent.hire_date);
      const hireYear = Number(agent.hire_date.slice(0, 4));
      for (const date of occurrencesOfMonthDay(month, day, from, days)) {
        const years = Number(date.slice(0, 4)) - hireYear;
        if (years <= 0) continue; // the hire date itself isn't an anniversary
        entries.push({
          date,
          kind: "anniversary",
          title: `${agent.name}'s ${years}-Year Anniversary`,
          subjectType: "agent",
          subjectId: agent.id,
          agentName: agent.name,
          agentPhone: agent.phone,
          agentEmail: agent.email,
          years,
        });
      }
    }
  }

  for (const event of companyEvents) {
    for (const date of occurrencesOfMonthDay(event.month, event.day, from, days)) {
      entries.push({
        date,
        kind: "holiday",
        title: event.name,
        subjectType: "company",
        subjectId: event.id,
      });
    }
  }

  for (const holiday of FLOATING_HOLIDAYS) {
    for (const date of occurrencesOfFloatingHoliday(holiday, from, days)) {
      entries.push({
        date,
        kind: "holiday",
        title: holiday.name,
        subjectType: "company",
        subjectId: null,
      });
    }
  }

  entries.sort((a, b) => a.date.localeCompare(b.date));

  return NextResponse.json(entries);
}
