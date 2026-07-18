<?php
declare(strict_types=1);

const APP_NAME = 'Restaurante';

function database_path(): string
{
    return dirname(__DIR__) . DIRECTORY_SEPARATOR . DATABASE_FILE;
}

function money(float $value): string
{
    return 'R$ ' . number_format($value, 2, ',', '.');
}
