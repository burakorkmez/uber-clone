import { DriverHome } from '@/components/driver-home';
import { PassengerHome } from '@/components/passenger-home';
import { useMe } from '@/lib/me';

export default function Home() {
  const { driver } = useMe();
  return driver ? <DriverHome driver={driver} /> : <PassengerHome />;
}
