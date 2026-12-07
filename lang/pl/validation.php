<?php

return [
    'required' => 'Pole :attribute jest wymagane.',
    'email' => 'Podaj poprawny adres e-mail.',
    'string' => 'Pole :attribute musi zawierać tekst.',
    'confirmed' => 'Powtórzone hasło nie jest takie samo.',
    'lowercase' => 'Pole :attribute musi zawierać małe litery.',
    'unique' => 'Ta wartość pola :attribute jest już zajęta.',
    'current_password' => 'Podane hasło jest nieprawidłowe.',
    'min' => ['string' => 'Pole :attribute musi mieć co najmniej :min znaków.'],
    'max' => ['string' => 'Pole :attribute może mieć maksymalnie :max znaków.'],
    'attributes' => [
        'name' => 'nazwa profilu', 'email' => 'adres e-mail', 'password' => 'hasło',
        'password_confirmation' => 'powtórzenie hasła', 'current_password' => 'obecne hasło',
    ],
];
