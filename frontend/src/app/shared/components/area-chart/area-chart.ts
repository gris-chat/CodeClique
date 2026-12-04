import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { MatCard, MatCardContent, MatCardHeader, MatCardTitle } from '@angular/material/card';
import { ChartConfiguration, ChartData } from 'chart.js';

@Component({
  selector: 'app-area-chart',
  templateUrl: './area-chart.html',
  styleUrl: './area-chart.scss',
  imports: [BaseChartDirective, MatCard, MatCardContent, MatCardHeader, MatCardTitle],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AreaChart {
  chartType = 'line' as const;

  readonly chartData = input.required<ChartData<'line', number[], string>>();

  chartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
      },
    },
    scales: {
      x: {
        display: true,
        grid: {
          display: false,
        },
      },
      y: {
        display: true,
        beginAtZero: true,
      },
    },
  };
}
