export type AppScreenName =
  | 'Home'
  | 'Dashboard'
  | 'LogSpend'
  | 'Bills'
  | 'More'
  | 'Needs'
  | 'Goals'
  | 'AddMoney'
  | 'FoodBudget'
  | 'Petrol'
  | 'VehicleCare'
  | 'Wishlist'
  | 'GoogleSplit'
  | 'Coach'
  | 'Settings'
  | 'PaydayWizard';

export type RootStackParamList = {
  MainTabs: undefined;
  Needs: undefined;
  Goals: undefined;
  AddMoney: undefined;
  FoodBudget: undefined;
  Petrol: undefined;
  VehicleCare: undefined;
  Wishlist: undefined;
  GoogleSplit: undefined;
  Coach: undefined;
  Settings: undefined;
  PaydayWizard: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  DashboardTab: { initialTab?: 'overview' | 'daily' | 'monthly' | 'all' } | undefined;
  LogSpendTab: undefined;
  BillsTab: undefined;
  MoreTab: undefined;
};
