import { PieChart as PieChartIcon,PlusCircle } from 'lucide-react';
import React from 'react';

import { appStyles } from './App.styles.ts';
import type {TabType} from "../entities/category/category.ts";

interface NavigationBarProps {
    activeTab: TabType;
    onChangeTab: (tab: TabType) => void;
}

export const NavigationBar: React.FC<NavigationBarProps> = ({ activeTab, onChangeTab }) => {
    return (
        <div style={appStyles.bottomBarContainer}>
            <div style={appStyles.bottomNav}>
                <button
                    onClick={() => onChangeTab('add')}
                    style={{ ...appStyles.navTab, ...(activeTab === 'add' ? appStyles.navTabActive : {}) }}
                >
                    <PlusCircle size={20} />
                    <span>Enter</span>
                </button>
                <button
                    onClick={() => onChangeTab('analytics')}
                    style={{ ...appStyles.navTab, ...(activeTab === 'analytics' ? appStyles.navTabActive : {}) }}
                >
                    <PieChartIcon size={20} />
                    <span>Analytics</span>
                </button>
            </div>
        </div>
    );
};