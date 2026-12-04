import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { ChartData } from 'chart.js';
import { BarChart } from '@shared/components/bar-chart/bar-chart';
import { AreaChart } from '@shared/components/area-chart/area-chart';
import { Api } from '@shared/services/api/api';

export interface DashboardResponse {
  syllabus: Record<string, {
    title: string;
    chapters: {
      title: string;
      stats: {
        lesson: { completed: { total: number } };
        quiz: { completed: { total: number } };
        exercise: { completed: { total: number } };
        total: number;
      };
    }[];
  }>;
  timeline: Record<string, {
    new_in_progress: number;
    new_completed: number;
    attempts: number;
  }>;
}


@Component({
  selector: 'app-dashboard',
  imports: [BarChart, AreaChart],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly api = inject(Api);

  readonly dashboard = this.api.get<DashboardResponse>(() => '/api/progress/dashboard/');

  readonly errorMessage = computed(() => {
    const error = this.dashboard.error();
    if (error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403)) {
      return 'Connecte-toi pour consulter tes statistiques.';
    }
    return error ? 'Impossible de charger les statistiques.' : null;
  });

  readonly hasProgressData = computed(() =>
    Object.values(this.dashboard.value()?.syllabus ?? {})
      .some(syllabus => syllabus.chapters.length > 0)
  );

  readonly hasActivityData = computed(() =>
    Object.keys(this.dashboard.value()?.timeline ?? {}).length > 0
  );

  readonly progressChartData = computed<ChartData<'bar', number[], string>>(() => {
    const syllabi = this.dashboard.value()?.syllabus ?? {};
    const chapters = Object.values(syllabi).flatMap(syllabus =>
      syllabus.chapters.map(chapter => {
        const { lesson, quiz, exercise, total } = chapter.stats;
        const completed = lesson.completed.total + quiz.completed.total + exercise.completed.total;
        return {
          label: `${syllabus.title} · ${chapter.title}`,
          completion: total > 0 ? (completed / total) * 100 : 0,
        };
      })
    );

    return {
      labels: chapters.map(chapter => chapter.label),
      datasets: [{
        data: chapters.map(chapter => chapter.completion),
        label: 'Terminés (%)',
        backgroundColor: '#6366f1',
        borderRadius: 5,
      }],
    };
  });

  readonly activityChartData = computed<ChartData<'line', number[], string>>(() => {
    const timeline = Object.entries(this.dashboard.value()?.timeline ?? {})
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB));

    return {
      labels: timeline.map(([date]) => {
        const [, month, day] = date.split('-');
        return month && day ? `${day}/${month}` : date;
      }),
      datasets: [
        {
          data: timeline.map(([, activity]) => activity.attempts),
          label: 'Tentatives',
          borderColor: '#6366f1',
          backgroundColor: 'rgba(99, 102, 241, 0.1)',
          fill: true,
          tension: 0.4,
        },
        {
          data: timeline.map(([, activity]) => activity.new_in_progress),
          label: 'Commencés',
          borderColor: '#f43f5e',
          backgroundColor: 'rgba(244, 63, 94, 0.1)',
          fill: true,
          tension: 0.4,
        },
        {
          data: timeline.map(([, activity]) => activity.new_completed),
          label: 'Terminés',
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          fill: true,
          tension: 0.4,
        },
      ],
    };
  });
}