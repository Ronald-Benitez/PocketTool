import { Tabs } from "expo-router";
import { Ionicons } from '@expo/vector-icons';

import StackBase from "@/src/components/navigation/stack-base";
import { useLanguage } from "@/src/lang/LanguageContext";

export default function Layout() {
    const { t } = useLanguage()

    return (
        <StackBase>
            <Tabs.Screen
                name="RecordsScreen"
                options={{
                    title: t("headers.records"),
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="wallet-outline" size={size} color={color as string | undefined} />
                    )
                }} />
            <Tabs.Screen
                name="CatalogsScreen"
                options={{
                    title: t("headers.catalogs"),
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="albums-outline" size={size} color={color as string | undefined} />
                    )
                }} />
            {/* Catalogs group their own routes; hide the legacy tabs but keep them
                reachable for deep links and the advanced catalog route guard. */}
            <Tabs.Screen
                name="PaymentMethodsScreen"
                options={{
                    title: t("headers.payments"),
                    href: null,
                }} />
            <Tabs.Screen
                name="CategoriesScreen"
                options={{
                    title: t("headers.categories"),
                    href: null,
                }} />
            <Tabs.Screen
                name="PaymentTypesScreen"
                options={{
                    title: t("headers.paymentTypes"),
                    href: null,
                }} />
            <Tabs.Screen
                name="RecordTypesScreen"
                options={{
                    title: t("headers.recordTypes"),
                    href: null,
                }} />
        </StackBase>
    );
}
