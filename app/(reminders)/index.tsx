import React from 'react';

import { RemindersScreen } from '@/src/components/reminders/RemindersScreen';
import { Screen } from '@/src/ui/primitives/Screen';

const RemindersRoute = () => (
  <Screen scroll edges={['left', 'right']} padded={false}>
    <RemindersScreen />
  </Screen>
);

export default RemindersRoute;
