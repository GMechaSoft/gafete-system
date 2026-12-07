import { checkPublicApiHealth } from '../composition/app-dependencies';
import { HomeScreen } from '../ui/screens/home-screen';

export default function HomeRoute() {
  return <HomeScreen checkApiHealth={checkPublicApiHealth} />;
}
