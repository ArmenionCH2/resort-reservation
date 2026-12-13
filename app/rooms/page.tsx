import Link from "next/link";
import { BedDouble, Check, Users } from "lucide-react";

import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { currency, formatDate, todayISO } from "@/lib/resort";

export const dynamic = "force-dynamic";

type RoomTypeRow = {
  id: string;
  name: string;
  description: string | null;
  base_price: number;
  base_capacity: number;
  max_capacity: number;
  amenities: string[] | null;
};

const fallbackRooms: RoomTypeRow[] = [
  {
    id: "",
    name: "Garden Deluxe",
    description: "Comfortable room near the main pool for couples and weekend stays.",
    base_price: 4800,
    base_capacity: 2,
    max_capacity: 3,
    amenities: ["Wifi", "Breakfast", "Pool access"],
  },
  {
    id: "",
    name: "Family Villa",
    description: "Spacious villa for groups with a lounge area and breakfast.",
    base_price: 8900,
    base_capacity: 4,
    max_capacity: 6,
    amenities: ["Wifi", "Breakfast", "Living area", "Parking"],
  },
  {
    id: "",
    name: "Ocean View Suite",
    description: "Premium suite with a balcony, view deck access, and late checkout.",
    base_price: 12500,
    base_capacity: 2,
    max_capacity: 4,
    amenities: ["Wifi", "Breakfast", "Balcony", "Late checkout"],
  },
];

export default async function RoomsPage() {
  const { supabase } = await getSession();
  const { data, error } = supabase
    ? await supabase
        .from("room_types")
        .select("id,name,description,base_price,base_capacity,max_capacity,amenities")
        .eq("is_active", true)
        .order("base_price", { ascending: true })
    : { data: null, error: null };

  const rooms = error || !data?.length ? fallbackRooms : (data as RoomTypeRow[]);
  const live = !error && !!data?.length;

  return (
    <main className="min-h-screen bg-background">
      <nav className="sticky top-0 z-20 w-full border-b border-border/60 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 text-sm">
          <Link href="/" className="font-semibold tracking-tight">
            KnT Resort
          </Link>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <AuthButton />
          </div>
        </div>
      </nav>

      <section className="mx-auto w-full max-w-6xl px-5 py-12">
        <div className="max-w-2xl">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Rooms
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">
            Pick your stay
          </h1>
          <p className="mt-3 text-muted-foreground">
            Rates are per night. Prices update with the number of nights you
            choose, and the front desk confirms every request.
          </p>
        </div>

        {!live ? (
          <div className="mt-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
            Showing the default room list. Run `supabase-schema.sql` in Supabase
            to load live inventory.
          </div>
        ) : null}

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <Card key={room.name} className="flex flex-col border-border/60">
              <CardHeader>
                <CardTitle className="text-2xl">{room.name}</CardTitle>
                <div className="flex items-center gap-4 pt-2 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Users className="h-4 w-4" />
                    {room.base_capacity}-{room.max_capacity} guests
                  </span>
                  <span className="flex items-center gap-1">
                    <BedDouble className="h-4 w-4" />
                    per night
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-5">
                <p className="text-sm leading-6 text-muted-foreground">
                  {room.description}
                </p>
                <ul className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {(room.amenities ?? []).map((amenity) => (
                    <li
                      key={amenity}
                      className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1"
                    >
                      <Check className="h-3 w-3" />
                      {amenity}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-semibold">
                      {currency.format(Number(room.base_price))}
                    </p>
                    <p className="text-xs text-muted-foreground">per night</p>
                  </div>
                  <Button asChild disabled={!room.id}>
                    <Link
                      href={
                        room.id
                          ? `/reserve?room=${room.id}&check_in=${todayISO()}`
                          : "/reserve"
                      }
                    >
                      Reserve
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-8 border-border/60">
          <CardContent className="flex flex-col gap-3 p-6 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
            <p>
              Today is {formatDate(todayISO())}. Check-in is from 2:00 PM and
              check-out is until 12:00 NN.
            </p>
            <Button asChild variant="outline">
              <Link href="/protected">View my reservations</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
