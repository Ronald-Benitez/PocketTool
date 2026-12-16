import React from 'react';

import { RemindersScreen } from '@/src/components/reminders/RemindersScreen';
import { Screen } from '@/src/ui/primitives/Screen';

const RemindersStandalone = () => (
  <Screen scroll edges={['left', 'right']} padded={false}>
    <RemindersScreen />
  </Screen>
);

export default RemindersStandalone;
